#!/usr/bin/env node
// sync-shared.mjs: Đồng bộ các mục từ kit/shared/ vào dự án/template và kiểm tra shared.lock.json.
//
// Cách dùng:
//   node vibecode/kit/tools/sync-shared.mjs --add <mục[,mục2]> --to <dự-án> [--source <shared-dir>]
//   node vibecode/kit/tools/sync-shared.mjs --write --to <dự-án> [--source <shared-dir>]
//   node vibecode/kit/tools/sync-shared.mjs --check --to <dự-án> [--source <shared-dir>]
//   node vibecode/kit/tools/sync-shared.mjs --check --all [--kit <kit-dir>] [--source <shared-dir>]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_KIT = path.resolve(__dirname, '..');
const DEFAULT_SHARED = path.join(DEFAULT_KIT, 'shared');

const SKIP_NAMES = new Set([
  'node_modules',
  '.wrangler',
  'dist',
  'test-results',
  '.kit',
  '.DS_Store',
  '.git',
]);

// Tệp riêng của template (§1.1 dòng 58): không bao giờ ghi đè và không bao giờ đưa vào shared.lock.json.
const TEMPLATE_OWNED_EXACT = new Set([
  'README.md',
  'template.json',
  'project.json',
  'shared.lock.json',
  'backend/core/app.ts',
  'backend/db/seed.sql',
  'web-app-frontend/core/App.tsx',
  'web-app-frontend/core/app-config.ts',
  'web-app-frontend/core/routes.ts',
  'web-app-frontend/core/nav.ts',
  'web-app-frontend/core/styles/theme.css',
]);

const TEMPLATE_OWNED_BASENAMES = new Set([
  'package.json',
  'package-lock.json',
  'wrangler.jsonc',
]);

export function toPosix(relPath) {
  return relPath.split(path.sep).join('/');
}

export function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function isTemplateOwned(relPath) {
  const norm = toPosix(relPath);
  if (TEMPLATE_OWNED_EXACT.has(norm)) return true;
  const base = path.posix.basename(norm);
  if (TEMPLATE_OWNED_BASENAMES.has(base)) return true;
  return false;
}

function walkFiles(dir, baseDir = dir, options = {}) {
  if (!fs.existsSync(dir)) return [];
  const { excludeTestsAndFixtures = false } = options;
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (SKIP_NAMES.has(entry.name)) continue;
    if (excludeTestsAndFixtures && entry.isDirectory() && entry.name === 'fixtures') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir, options));
    } else if (entry.isFile()) {
      if (excludeTestsAndFixtures && entry.name.endsWith('.test.mjs')) continue;
      results.push({
        srcPath: full,
        relPath: toPosix(path.relative(baseDir, full)),
      });
    }
  }
  return results;
}

export function listSharedModules(sharedDir) {
  const names = new Set();
  for (const side of ['backend', 'web-app-frontend']) {
    const modRoot = path.join(sharedDir, side, 'modules');
    if (!fs.existsSync(modRoot)) continue;
    for (const entry of fs.readdirSync(modRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && !SKIP_NAMES.has(entry.name)) {
        names.add(entry.name);
      }
    }
  }
  return [...names].sort();
}

function readSharedModuleNeeds(sharedDir, modName) {
  const needs = new Set();
  for (const side of ['backend', 'web-app-frontend']) {
    const specPath = path.join(sharedDir, side, 'modules', modName, 'SPEC.md');
    if (!fs.existsSync(specPath)) continue;
    const text = fs.readFileSync(specPath, 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = /^\s*needs\s*:\s*(.+)$/i.exec(line);
      if (m) {
        for (const item of m[1].split(',')) {
          const clean = item.trim();
          if (clean && clean !== '-' && clean !== '–') needs.add(clean);
        }
      }
    }
  }
  return [...needs];
}

export function resolveSharedItems(sharedDir, requestedItems) {
  const availableMods = new Set(listSharedModules(sharedDir));
  const resolved = new Set();
  const visiting = new Set();

  function visit(item) {
    if (resolved.has(item)) return;
    if (visiting.has(item)) return;
    if (item === 'core') {
      resolved.add('core');
      return;
    }
    if (!availableMods.has(item)) {
      const availStr = availableMods.size ? [...availableMods].join(', ') : '(chưa có module shared nào)';
      throw new Error(`Không tìm thấy mục shared "${item}" trong ${sharedDir}. Các module hiện có: core, ${availStr}`);
    }
    visiting.add(item);
    for (const dep of readSharedModuleNeeds(sharedDir, item)) {
      if (availableMods.has(dep) || dep === 'core') {
        visit(dep);
      }
    }
    visiting.delete(item);
    resolved.add(item);
  }

  for (const item of requestedItems) {
    visit(item);
  }
  // Giữ thứ tự ổn định: core trước, sau đó các module theo alphabet
  const ordered = [];
  if (resolved.has('core')) ordered.push('core');
  for (const item of [...resolved].sort()) {
    if (item !== 'core') ordered.push(item);
  }
  return ordered;
}

/**
 * Thu thập danh sách tệp { srcPath, destRelPath } cho một danh sách mục shared.
 */
export function collectSharedFiles(sharedDir, items) {
  const fileMap = new Map();

  const addFile = (srcPath, destRelPath) => {
    const norm = toPosix(destRelPath);
    if (isTemplateOwned(norm)) return;
    fileMap.set(norm, { srcPath, destRelPath: norm });
  };

  for (const item of items) {
    if (item === 'core') {
      // root/ -> gốc dự án
      for (const f of walkFiles(path.join(sharedDir, 'root'))) {
        addFile(f.srcPath, f.relPath);
      }
      // tooling/ -> tooling/ (bỏ *.test.mjs và fixtures/)
      for (const f of walkFiles(path.join(sharedDir, 'tooling'), path.join(sharedDir, 'tooling'), {
        excludeTestsAndFixtures: true,
      })) {
        addFile(f.srcPath, `tooling/${f.relPath}`);
      }
      // tests/ -> tests/
      for (const f of walkFiles(path.join(sharedDir, 'tests'))) {
        addFile(f.srcPath, `tests/${f.relPath}`);
      }
      // backend/core/ -> backend/core/
      for (const f of walkFiles(path.join(sharedDir, 'backend', 'core'))) {
        addFile(f.srcPath, `backend/core/${f.relPath}`);
      }
      // web-app-frontend/core/ -> web-app-frontend/core/
      for (const f of walkFiles(path.join(sharedDir, 'web-app-frontend', 'core'))) {
        addFile(f.srcPath, `web-app-frontend/core/${f.relPath}`);
      }
    } else {
      // Module shared: backend/modules/<m>/, web-app-frontend/modules/<m>/, backend/db/migrations/NNNN_<m>-*.sql
      for (const side of ['backend', 'web-app-frontend']) {
        const modDir = path.join(sharedDir, side, 'modules', item);
        for (const f of walkFiles(modDir)) {
          addFile(f.srcPath, `${side}/modules/${item}/${f.relPath}`);
        }
      }
      const migDir = path.join(sharedDir, 'backend', 'db', 'migrations');
      if (fs.existsSync(migDir)) {
        const migPattern = new RegExp(`^\\d{4}_${item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:-|_|\\.).*\\.sql$`);
        for (const entry of fs.readdirSync(migDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
          if (entry.isFile() && migPattern.test(entry.name)) {
            addFile(path.join(migDir, entry.name), `backend/db/migrations/${entry.name}`);
          }
        }
      }
    }
  }

  return [...fileMap.values()].sort((a, b) => a.destRelPath.localeCompare(b.destRelPath));
}

export function readLock(targetDir) {
  const lockPath = path.join(targetDir, 'shared.lock.json');
  if (!fs.existsSync(lockPath)) return null;
  return JSON.parse(fs.readFileSync(lockPath, 'utf8'));
}

export function writeLock(targetDir, items, filesRecord) {
  const lockPath = path.join(targetDir, 'shared.lock.json');
  const sortedFiles = {};
  for (const k of Object.keys(filesRecord).sort()) {
    sortedFiles[k] = filesRecord[k];
  }
  const data = {
    version: 1,
    items: [...items],
    files: sortedFiles,
  };
  fs.writeFileSync(lockPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
  return lockPath;
}

/**
 * Đồng bộ shared vào targetDir.
 * - addItems: danh sách mục cần thêm (vd ['core', 'auth'])
 * - writeExisting: nếu true, đọc items từ shared.lock.json hiện tại rồi gộp với addItems
 */
export function syncShared({ targetDir, sharedDir = DEFAULT_SHARED, addItems = [], writeExisting = false }) {
  if (!fs.existsSync(targetDir)) {
    throw new Error(`Không tìm thấy thư mục dự án: ${targetDir}`);
  }
  if (!fs.existsSync(sharedDir)) {
    throw new Error(`Không tìm thấy thư mục shared: ${sharedDir}`);
  }

  const existingLock = readLock(targetDir);
  const existingItems = Array.isArray(existingLock?.items) ? existingLock.items : [];

  if (writeExisting && !existingLock && addItems.length === 0) {
    throw new Error(`Không tìm thấy shared.lock.json tại ${targetDir}. Dùng --add <mục> để khởi tạo.`);
  }

  const mergedRequested = [...new Set([...existingItems, ...addItems])];
  if (mergedRequested.length === 0) {
    throw new Error('Không có mục shared nào để đồng bộ.');
  }

  const resolvedItems = resolveSharedItems(sharedDir, mergedRequested);
  const files = collectSharedFiles(sharedDir, resolvedItems);

  const current = new Set(files.map(file => file.destRelPath));
  const retired = [];
  for (const [relPath, hash] of Object.entries(existingLock?.files ?? {})) {
    if (current.has(relPath)) continue;
    if (isTemplateOwned(relPath) || path.isAbsolute(relPath) || relPath.split(/[\\/]/).some(part => !part || part === '..' || part === '.')) {
      throw new Error(`Đường dẫn cũ không hợp lệ trong lock: ${relPath}`);
    }
    const dest = path.join(targetDir, relPath);
    if (!fs.existsSync(dest)) continue;
    const real = fs.realpathSync(dest);
    if (!real.startsWith(fs.realpathSync(targetDir) + path.sep) || !fs.lstatSync(dest).isFile() || sha256File(dest) !== hash) {
      throw new Error(`Tệp shared cũ đã thay đổi: ${relPath}`);
    }
    retired.push(dest);
  }

  const filesRecord = {};
  let copiedCount = 0;

  for (const { srcPath, destRelPath } of files) {
    const destPath = path.join(targetDir, destRelPath);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.copyFileSync(srcPath, destPath);
    filesRecord[destRelPath] = sha256File(destPath);
    copiedCount++;
  }

  for (const dest of retired) fs.unlinkSync(dest);
  const lockPath = writeLock(targetDir, resolvedItems, filesRecord);
  return {
    items: resolvedItems,
    copiedCount,
    lockPath,
    files: filesRecord,
  };
}

/**
 * Kiểm tra một dự án/template:
 * 1) shared.lock.json tồn tại và hợp lệ
 * 2) Tệp trên đĩa khớp SHA-256 trong shared.lock.json
 * 3) shared.lock.json khớp với kit/shared/ hiện tại (cho các mục trong lock.items)
 */
export function checkSharedProject({ targetDir, sharedDir = DEFAULT_SHARED }) {
  const errors = [];
  const lockPath = path.join(targetDir, 'shared.lock.json');

  if (!fs.existsSync(lockPath)) {
    return { ok: false, errors: [`Thiếu shared.lock.json tại ${targetDir}`], checked: 0 };
  }

  let lock;
  try {
    lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  } catch (err) {
    return { ok: false, errors: [`shared.lock.json không hợp lệ: ${err.message}`], checked: 0 };
  }

  if (!lock || typeof lock !== 'object' || !lock.files || typeof lock.files !== 'object' || Array.isArray(lock.files)) {
    return { ok: false, errors: ['shared.lock.json thiếu trường "files" hợp lệ'], checked: 0 };
  }

  let checked = 0;
  for (const [relPath, entry] of Object.entries(lock.files)) {
    const expectedRaw = typeof entry === 'string' ? entry : entry?.sha256;
    if (!expectedRaw || typeof expectedRaw !== 'string') {
      errors.push(`Hash không hợp lệ cho ${relPath} trong shared.lock.json`);
      continue;
    }
    const expected = expectedRaw.replace(/^sha256:/, '').toLowerCase();
    const fullPath = path.join(targetDir, relPath);
    if (!fs.existsSync(fullPath)) {
      errors.push(`Thiếu tệp shared đã khoá: ${relPath}`);
      continue;
    }
    const actual = sha256File(fullPath).toLowerCase();
    checked++;
    if (actual !== expected) {
      errors.push(`Tệp shared bị sửa trên đĩa: ${relPath}`);
    }
  }

  // So sánh với kit/shared/ nếu lock có danh sách items
  if (Array.isArray(lock.items) && lock.items.length > 0 && fs.existsSync(sharedDir)) {
    try {
      const expectedFiles = collectSharedFiles(sharedDir, lock.items);
      const expectedMap = new Map(expectedFiles.map((f) => [f.destRelPath, sha256File(f.srcPath).toLowerCase()]));

      for (const [relPath, srcHash] of expectedMap.entries()) {
        const lockEntry = lock.files[relPath];
        if (!lockEntry) {
          errors.push(`shared.lock.json thiếu tệp mới từ kit/shared: ${relPath}`);
          continue;
        }
        const lockHash = (typeof lockEntry === 'string' ? lockEntry : lockEntry?.sha256 || '')
          .replace(/^sha256:/, '')
          .toLowerCase();
        if (lockHash !== srcHash) {
          errors.push(`shared.lock.json cũ hơn kit/shared tại: ${relPath}`);
        }
      }

      for (const relPath of Object.keys(lock.files)) {
        if (!expectedMap.has(relPath)) {
          errors.push(`shared.lock.json chứa tệp không còn trong kit/shared: ${relPath}`);
        }
      }
    } catch (err) {
      errors.push(`Lỗi đối chiếu với kit/shared: ${err.message}`);
    }
  }

  return { ok: errors.length === 0, errors, checked };
}

export function checkAllTemplates({ kitDir = DEFAULT_KIT, sharedDir = DEFAULT_SHARED, templatesDir }) {
  const tDir = templatesDir || path.join(kitDir, 'templates');
  if (!fs.existsSync(tDir)) {
    return { ok: false, results: [], errors: [`Không tìm thấy thư mục templates: ${tDir}`] };
  }
  const entries = fs
    .readdirSync(tDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !SKIP_NAMES.has(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  const results = [];
  let allOk = true;
  for (const entry of entries) {
    const targetDir = path.join(tDir, entry.name);
    const res = checkSharedProject({ targetDir, sharedDir });
    results.push({ id: entry.name, ...res });
    if (!res.ok) allOk = false;
  }
  return { ok: allOk, results, errors: [] };
}

function printUsage() {
  console.log(`Cách dùng:
  sync-shared.mjs --add <mục[,mục2]> --to <dự-án> [--source <shared-dir>]
  sync-shared.mjs --write --to <dự-án> [--source <shared-dir>]
  sync-shared.mjs --check --to <dự-án> [--source <shared-dir>]
  sync-shared.mjs --check --all [--kit <kit-dir>] [--source <shared-dir>]`);
}

function parseArgs(argv) {
  const args = {
    add: [],
    write: false,
    check: false,
    all: false,
    to: undefined,
    source: DEFAULT_SHARED,
    kit: DEFAULT_KIT,
    templates: undefined,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const take = () => {
      if (i + 1 >= argv.length) {
        console.error(`Thiếu giá trị sau ${a}.`);
        process.exit(1);
      }
      return argv[++i];
    };
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--add') {
      for (const item of take().split(',')) {
        const trimmed = item.trim();
        if (trimmed) args.add.push(trimmed);
      }
    } else if (a === '--write') args.write = true;
    else if (a === '--check') args.check = true;
    else if (a === '--all') args.all = true;
    else if (a === '--to' || a === '--target') args.to = path.resolve(take());
    else if (a === '--source') args.source = path.resolve(take());
    else if (a === '--kit') args.kit = path.resolve(take());
    else if (a === '--templates') args.templates = path.resolve(take());
    else if (!a.startsWith('--') && !args.to) args.to = path.resolve(a);
    else {
      console.error(`Không hiểu tuỳ chọn ${a}.`);
      process.exit(1);
    }
  }
  return args;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    process.exit(0);
  }

  if (args.check) {
    if (args.all) {
      const res = checkAllTemplates({
        kitDir: args.kit,
        sharedDir: args.source,
        templatesDir: args.templates,
      });
      for (const e of res.errors) console.error(`LỖI: ${e}`);
      for (const r of res.results) {
        if (r.ok) {
          console.log(`OK: ${r.id} (${r.checked} tệp)`);
        } else {
          console.error(`LỖI: ${r.id}`);
          for (const err of r.errors) console.error(`  - ${err}`);
        }
      }
      process.exit(res.ok ? 0 : 1);
    }

    const targetDir = args.to || process.cwd();
    const res = checkSharedProject({ targetDir, sharedDir: args.source });
    if (res.ok) {
      console.log(`sync-shared: OK (${res.checked} tệp khớp lock và kit/shared)`);
      process.exit(0);
    } else {
      for (const err of res.errors) console.error(`LỖI: ${err}`);
      process.exit(1);
    }
  }

  if (args.add.length > 0 || args.write) {
    const targetDir = args.to || process.cwd();
    try {
      const res = syncShared({
        targetDir,
        sharedDir: args.source,
        addItems: args.add,
        writeExisting: args.write || args.add.length > 0,
      });
      console.log(`Đã đồng bộ [${res.items.join(', ')}] (${res.copiedCount} tệp) → ${targetDir}`);
      process.exit(0);
    } catch (err) {
      console.error(`LỖI: ${err.message}`);
      process.exit(1);
    }
  }

  printUsage();
  process.exit(1);
}
