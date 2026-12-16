#!/usr/bin/env node
// add.mjs: Thêm module từ template khác hoặc từ kit/shared/ vào dự án.
//
// Cách dùng:
//   node vibecode/kit/tools/add.mjs --from shared --module <x> --to <dự-án>
//   node vibecode/kit/tools/add.mjs --from <template> --module <x> --to <dự-án>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { syncShared, toPosix } from './sync-shared.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_KIT = path.resolve(__dirname, '..');
const DEFAULT_SHARED = path.join(DEFAULT_KIT, 'shared');
const DEFAULT_TEMPLATES = path.join(DEFAULT_KIT, 'templates');

const SKIP_NAMES = new Set([
  'node_modules',
  '.wrangler',
  'dist',
  'test-results',
  '.kit',
  '.DS_Store',
  '.git',
]);

// skipE2e: fast-mode projects (project.json "mode": "nhanh") do not take module Playwright tests (*.e2e.ts).
function copyDir(src, dest, skipE2e = false) {
  if (!fs.existsSync(src)) return 0;
  let count = 0;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP_NAMES.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyDir(s, d, skipE2e);
    } else if (entry.isFile()) {
      if (skipE2e && entry.name.endsWith('.e2e.ts')) continue;
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

function listModulesInDir(projectDir) {
  const mods = new Set();
  for (const side of ['backend', 'web-app-frontend']) {
    const dir = path.join(projectDir, side, 'modules');
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && !SKIP_NAMES.has(entry.name)) {
        mods.add(entry.name);
      }
    }
  }
  return [...mods].sort();
}

function hasModule(projectDir, modName) {
  return (
    fs.existsSync(path.join(projectDir, 'backend', 'modules', modName)) ||
    fs.existsSync(path.join(projectDir, 'web-app-frontend', 'modules', modName))
  );
}

function readModuleNeeds(projectDir, modName) {
  const needs = new Set();
  for (const side of ['backend', 'web-app-frontend']) {
    const specPath = path.join(projectDir, side, 'modules', modName, 'SPEC.md');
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

function nextMigrationNumber(targetDir) {
  const migDir = path.join(targetDir, 'backend', 'db', 'migrations');
  if (!fs.existsSync(migDir)) return 100;
  let maxNum = 99;
  for (const entry of fs.readdirSync(migDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const m = /^(\d{4})_/.exec(entry.name);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (n >= 100 && n > maxNum) maxNum = n;
    }
  }
  return maxNum + 1;
}

function copyModuleMigrations(srcDir, targetDir, modName) {
  const srcMigDir = path.join(srcDir, 'backend', 'db', 'migrations');
  if (!fs.existsSync(srcMigDir)) return [];
  const escaped = modName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^(\\d{4})_(${escaped}(?:-|_|\\.).*\\.sql)$`);
  const matches = fs
    .readdirSync(srcMigDir, { withFileTypes: true })
    .filter((e) => e.isFile() && pattern.test(e.name))
    .map((e) => e.name)
    .sort();

  if (matches.length === 0) return [];
  const destMigDir = path.join(targetDir, 'backend', 'db', 'migrations');
  fs.mkdirSync(destMigDir, { recursive: true });

  let nextNum = nextMigrationNumber(targetDir);
  const copied = [];
  for (const fileName of matches) {
    const m = pattern.exec(fileName);
    const suffix = m[2];
    const newName = `${String(nextNum).padStart(4, '0')}_${suffix}`;
    fs.copyFileSync(path.join(srcMigDir, fileName), path.join(destMigDir, newName));
    copied.push({ from: fileName, to: newName });
    nextNum++;
  }
  return copied;
}

function extractPackageImports(dir) {
  const pkgs = new Set();
  if (!fs.existsSync(dir)) return pkgs;

  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      if (SKIP_NAMES.has(entry.name)) continue;
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
        const src = fs.readFileSync(full, 'utf8');
        const re = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"]([^'"]+)['"]/g;
        let m;
        while ((m = re.exec(src)) !== null) {
          const spec = m[1];
          if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('node:') || spec.startsWith('@/')) continue;
          if (spec === 'backend/contract' || spec.startsWith('backend/')) continue;
          const parts = spec.split('/');
          const pkgName = spec.startsWith('@') && parts.length >= 2 ? `${parts[0]}/${parts[1]}` : parts[0];
          pkgs.add(pkgName);
        }
      }
    }
  };
  walk(dir);
  return pkgs;
}

function readJsonIfExists(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function syncSideDependencies(srcDir, targetDir, side, moduleDirs) {
  const imports = new Set();
  for (const d of moduleDirs) {
    for (const pkg of extractPackageImports(d)) imports.add(pkg);
  }
  if (imports.size === 0) return [];

  const srcSidePkg = readJsonIfExists(path.join(srcDir, side, 'package.json'));
  const srcRootPkg = readJsonIfExists(path.join(srcDir, 'package.json'));
  const destPkgPath = path.join(targetDir, side, 'package.json');
  const destPkg = readJsonIfExists(destPkgPath);
  if (!destPkg) return [];

  const added = [];
  for (const pkg of [...imports].sort()) {
    const alreadyInDest =
      (destPkg.dependencies && pkg in destPkg.dependencies) ||
      (destPkg.devDependencies && pkg in destPkg.devDependencies);
    if (alreadyInDest) continue;

    let section = null;
    let version = null;
    if (srcSidePkg?.dependencies?.[pkg]) {
      section = 'dependencies';
      version = srcSidePkg.dependencies[pkg];
    } else if (srcSidePkg?.devDependencies?.[pkg]) {
      section = 'devDependencies';
      version = srcSidePkg.devDependencies[pkg];
    } else if (srcRootPkg?.dependencies?.[pkg]) {
      section = 'dependencies';
      version = srcRootPkg.dependencies[pkg];
    } else if (srcRootPkg?.devDependencies?.[pkg]) {
      section = 'devDependencies';
      version = srcRootPkg.devDependencies[pkg];
    }

    if (section && version) {
      destPkg[section] = destPkg[section] || {};
      destPkg[section][pkg] = version;
      added.push(`${side}/${section}: ${pkg}@${version}`);
    }
  }

  if (added.length > 0) {
    fs.writeFileSync(destPkgPath, JSON.stringify(destPkg, null, 2) + '\n', 'utf8');
  }
  return added;
}

function listSubmodules(srcDir) {
  const subs = new Set();
  for (const side of ['backend', 'web-app-frontend']) {
    const subRoot = path.join(srcDir, side, 'submodules');
    if (!fs.existsSync(subRoot)) continue;
    for (const entry of fs.readdirSync(subRoot, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.includes('--')) {
        subs.add(entry.name);
      }
    }
  }
  return [...subs].sort();
}

export function addModule({
  from,
  modules,
  targetDir,
  sharedDir = DEFAULT_SHARED,
  templatesDir = DEFAULT_TEMPLATES,
}) {
  if (!from) throw new Error('Thiếu --from <template|shared>.');
  if (!modules || modules.length === 0) throw new Error('Thiếu --module <tên-module>.');
  if (!fs.existsSync(targetDir)) throw new Error(`Không tìm thấy thư mục dự án đích: ${targetDir}`);
  const fast = (readJsonIfExists(path.join(targetDir, 'project.json')) || {}).mode === 'nhanh';

  if (from === 'shared') {
    const res = syncShared({
      targetDir,
      sharedDir,
      addItems: modules,
      writeExisting: true,
    });
    return {
      source: 'shared',
      modules: res.items,
      copiedFiles: res.copiedCount,
      migrations: [],
      submodules: [],
      addedDeps: [],
      missingNeeds: [],
      wiringHints: [
        'backend/core/app.ts',
        'web-app-frontend/core/App.tsx',
        'web-app-frontend/core/routes.ts',
        'web-app-frontend/core/nav.ts',
      ],
    };
  }

  const srcDir = fs.existsSync(from) && fs.statSync(from).isDirectory()
    ? path.resolve(from)
    : path.join(templatesDir, from);

  if (!fs.existsSync(srcDir)) {
    throw new Error(`Không tìm thấy template nguồn "${from}" tại ${srcDir}.`);
  }

  const available = listModulesInDir(srcDir);
  for (const mod of modules) {
    if (!hasModule(srcDir, mod)) {
      const availStr = available.length ? available.join(', ') : '(không có module nào)';
      throw new Error(`Không tìm thấy module "${mod}" trong ${from}. Các module hiện có: ${availStr}`);
    }
  }

  let copiedFiles = 0;
  const allMigrations = [];
  const copiedSubmodules = [];
  const addedDeps = [];
  const backendModDirs = [];
  const frontendModDirs = [];

  for (const mod of modules) {
    for (const side of ['backend', 'web-app-frontend']) {
      const srcMod = path.join(srcDir, side, 'modules', mod);
      const destMod = path.join(targetDir, side, 'modules', mod);
      if (fs.existsSync(srcMod)) {
        copiedFiles += copyDir(srcMod, destMod, fast);
        if (side === 'backend') backendModDirs.push(srcMod);
        else frontendModDirs.push(srcMod);
      }
    }
    allMigrations.push(...copyModuleMigrations(srcDir, targetDir, mod));
  }

  // Kiểm tra submodules/<a>--<b> liên quan và đủ cả 2 đầu ở dự án đích
  const allSubmodules = listSubmodules(srcDir);
  for (const subName of allSubmodules) {
    const [a, b] = subName.split('--');
    if (!a || !b) continue;
    if (!modules.includes(a) && !modules.includes(b)) continue;
    if (hasModule(targetDir, a) && hasModule(targetDir, b)) {
      let copiedSub = false;
      for (const side of ['backend', 'web-app-frontend']) {
        const srcSub = path.join(srcDir, side, 'submodules', subName);
        const destSub = path.join(targetDir, side, 'submodules', subName);
        if (fs.existsSync(srcSub)) {
          copiedFiles += copyDir(srcSub, destSub, fast);
          copiedSub = true;
          if (side === 'backend') backendModDirs.push(srcSub);
          else frontendModDirs.push(srcSub);
        }
      }
      if (copiedSub) {
        copiedSubmodules.push(subName);
        allMigrations.push(...copyModuleMigrations(srcDir, targetDir, subName));
      }
    }
  }

  // Cập nhật package.json cho backend/ và web-app-frontend/
  addedDeps.push(...syncSideDependencies(srcDir, targetDir, 'backend', backendModDirs));
  addedDeps.push(...syncSideDependencies(srcDir, targetDir, 'web-app-frontend', frontendModDirs));

  // Kiểm tra needs còn thiếu ở dự án đích
  const missingNeeds = new Set();
  for (const mod of modules) {
    for (const dep of readModuleNeeds(targetDir, mod)) {
      if (!hasModule(targetDir, dep)) {
        missingNeeds.add(`${mod} -> ${dep}`);
      }
    }
  }

  return {
    source: toPosix(from),
    modules,
    copiedFiles,
    migrations: allMigrations,
    submodules: copiedSubmodules,
    addedDeps,
    missingNeeds: [...missingNeeds],
    wiringHints: [
      'backend/core/app.ts',
      'backend/contract.ts',
      'web-app-frontend/core/App.tsx',
      'web-app-frontend/core/routes.ts',
      'web-app-frontend/core/nav.ts',
    ],
  };
}

function printUsage() {
  console.log(`Cách dùng:
  add.mjs --from shared --module <x> --to <dự-án>
  add.mjs --from <template> --module <x> --to <dự-án>`);
}

function parseArgs(argv) {
  const args = {
    from: undefined,
    modules: [],
    to: process.cwd(),
    shared: DEFAULT_SHARED,
    templates: DEFAULT_TEMPLATES,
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
    else if (a === '--from') args.from = take();
    else if (a === '--module' || a === '--modules') {
      for (const m of take().split(',')) {
        const clean = m.trim();
        if (clean) args.modules.push(clean);
      }
    } else if (a === '--to') args.to = path.resolve(take());
    else if (a === '--shared') args.shared = path.resolve(take());
    else if (a === '--templates') args.templates = path.resolve(take());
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
  try {
    const res = addModule({
      from: args.from,
      modules: args.modules,
      targetDir: args.to,
      sharedDir: args.shared,
      templatesDir: args.templates,
    });
    console.log(`Đã thêm [${res.modules.join(', ')}] từ ${res.source} (${res.copiedFiles} tệp).`);
    if (res.migrations.length > 0) {
      console.log(`Migrations: ${res.migrations.map((m) => `${m.from} -> ${m.to}`).join(', ')}`);
    }
    if (res.submodules.length > 0) {
      console.log(`Submodules đã chép: ${res.submodules.join(', ')}`);
    }
    if (res.addedDeps.length > 0) {
      console.log(`Thư viện đã thêm vào package.json: ${res.addedDeps.join(', ')}`);
    }
    if (res.missingNeeds.length > 0) {
      console.warn(`CẢNH BÁO needs còn thiếu: ${res.missingNeeds.join(', ')}`);
    }
    console.log(`Chỗ nối tay còn lại: ${res.wiringHints.join(', ')}`);
    process.exit(0);
  } catch (err) {
    console.error(`LỖI: ${err.message}`);
    process.exit(1);
  }
}
