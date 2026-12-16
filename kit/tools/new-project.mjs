#!/usr/bin/env node
// Creates a student project directly from a template in kit/templates/<id>/.
// Usage (run from vibecode/):
//   node kit/tools/new-project.mjs "VIBECODE-3 | template:<id>" --name <slug> [--title "Tên ứng dụng"] [--mode nhanh|chi-tiet] [--root <dir>]
//   --name   project folder: 1-3 English words, kebab-case ASCII. If projects/<slug> exists, -2, -3 ... is used.
//   --title  app name shown in the UI (default: the template's own Vietnamese name)
//   --mode   nhanh (default): drop the module Playwright tests (*.e2e.ts under backend/ and web-app-frontend/; tests/smoke.e2e.ts stays
//            for screenshots) and refresh tests/baseline.json; chi-tiet: keep everything. Written to project.json "mode".
//   --root   base folder that holds projects/ (default: vibecode/; tests use a temp folder)
// Copies kit/templates/<id>/ to <root>/projects/<slug>/ (skipping node_modules, .wrangler, dist, test-results, .kit, .DS_Store, template.json, preview/),
// renames package.json and backend/wrangler.jsonc, writes project.json and specs/PLAN.md, then (if git is installed) makes it a git repo
// with one first commit. Node >= 20, no dependencies.
// Exit codes: 0 ok, 1 error (message in Vietnamese on stderr).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = path.join(KIT, 'templates');
const SKIP = new Set(['node_modules', '.wrangler', 'dist', 'test-results', '.kit', '.DS_Store']);
const SKIP_TOP = new Set(['template.json', 'preview', 'docs']);
const SLUG = /^[a-z0-9]+(-[a-z0-9]+){0,2}$/;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { code: undefined, name: undefined, title: undefined, mode: 'nhanh', root: path.resolve(KIT, '..') };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const take = () => {
      if (i + 1 >= argv.length) fail(`Thiếu giá trị sau ${a}.`);
      return argv[++i];
    };
    if (a === '--name') args.name = take();
    else if (a === '--title') args.title = take();
    else if (a === '--mode') args.mode = take();
    else if (a === '--root') args.root = path.resolve(take());
    else if (a.startsWith('--')) fail(`Không hiểu tuỳ chọn ${a}.`);
    else positional.push(a);
  }
  args.code = positional[0];
  return args;
}

function listTemplates() {
  return fs
    .readdirSync(TEMPLATES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(TEMPLATES, e.name, 'template.json')))
    .map((e) => e.name)
    .sort();
}

// "VIBECODE-3 | template:todo" -> "todo". Tolerates extra spaces and any case in the prefix.
function templateIdFromCode(code) {
  if (!code) fail('Thiếu mã mẫu. Ví dụ: node kit/tools/new-project.mjs "VIBECODE-3 | template:team-checklist" --name todo-app');
  if (/^\s*vibecode\s*-\s*[12]\b/i.test(code)) {
    fail('Mã này thuộc kiểu cũ, không dùng được nữa: hãy chọn lại mẫu ở kit/preview/index.html rồi bấm "Sao chép mã".');
  }
  const m = /^\s*vibecode\s*-\s*3\s*\|\s*template\s*:\s*([A-Za-z0-9-]+)\s*$/i.exec(code);
  if (!m) fail('Mã không đúng dạng "VIBECODE-3 | template:<tên mẫu>". Hãy chọn lại mẫu ở kit/preview/index.html rồi bấm "Sao chép mã".');
  return m[1].toLowerCase();
}

function uniqueSlug(projectsDir, slug) {
  if (!fs.existsSync(path.join(projectsDir, slug))) return slug;
  for (let n = 2; ; n++) {
    if (!fs.existsSync(path.join(projectsDir, `${slug}-${n}`))) return `${slug}-${n}`;
  }
}

function copyDir(from, to, top = true) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP.has(e.name) || (top && SKIP_TOP.has(e.name))) continue;
    const a = path.join(from, e.name);
    const b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b, false);
    else fs.copyFileSync(a, b);
  }
}

const read = (file) => fs.readFileSync(file, 'utf8');
const write = (file, text) => fs.writeFileSync(file, text);

function firstExisting(dest, candidates) {
  for (const rel of candidates) {
    const p = path.join(dest, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function renameProject(dest, slug, title) {
  // package.json and package-lock.json: the project name.
  const pkgFile = path.join(dest, 'package.json');
  const oldName = JSON.parse(read(pkgFile)).name;
  write(pkgFile, read(pkgFile).replace(`"name": "${oldName}"`, `"name": "${slug}"`));
  const lockFile = path.join(dest, 'package-lock.json');
  if (fs.existsSync(lockFile)) {
    const lock = JSON.parse(read(lockFile));
    lock.name = slug;
    if (lock.packages?.['']) lock.packages[''].name = slug;
    write(lockFile, JSON.stringify(lock, null, 2) + '\n');
  }
  // wrangler.jsonc: the Worker name, and the database/bucket name when it contains the template's name.
  const wranglerFile = firstExisting(dest, ['backend/wrangler.jsonc', 'wrangler.jsonc']);
  if (wranglerFile) write(wranglerFile, read(wranglerFile).split(oldName).join(slug));
  // Optional app name in the UI.
  if (title) {
    const configFile = path.join(dest, 'web-app-frontend/core/app-config.ts');
    if (fs.existsSync(configFile)) {
      const literal = `'${title.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
      write(configFile, read(configFile).replace(/(export const appName = ).*;/, `$1${literal};`));
    }
    const htmlFile = firstExisting(dest, ['web-app-frontend/index.html', 'fe/index.html']);
    if (htmlFile) {
      const escaped = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
      write(htmlFile, read(htmlFile).replace(/<title>.*<\/title>/, `<title>${escaped}</title>`));
    }
  }
}

function buildProjectJson(meta, id, code, mode) {
  return {
    template: id,
    mode,
    templateTitleVi: meta.titleVi || id,
    code,
    version: 0,
    updatedAt: new Date().toISOString().slice(0, 10),
    cloud: {
      app: null,
      db: null,
      repo: null,
      url: null,
      status: null,
    },
    lastBackup: null,
  };
}

function planText(meta) {
  return `<!-- max-lines: 50 -->
# Kế hoạch

Trạng thái: xong
Đang chờ: –

## Việc tiếp theo
- Mở ứng dụng bằng \`sh start.sh\` rồi hỏi khách muốn thêm hoặc đổi gì so với mẫu "${meta.titleVi}".

## Đang làm
- Chưa có việc đang làm.
`;
}

// Fast mode: remove module Playwright tests (keep tests/smoke.e2e.ts, used for screenshots), then refresh the test-count baseline.
function stripModuleE2e(dest) {
  let removed = 0;
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.e2e.ts')) { fs.rmSync(p); removed++; }
    }
  };
  for (const side of ['backend', 'web-app-frontend']) {
    if (fs.existsSync(path.join(dest, side))) walk(path.join(dest, side));
  }
  if (fs.existsSync(path.join(dest, 'tooling/check-tests.mjs'))) {
    spawnSync(process.execPath, ['tooling/check-tests.mjs', '--update-baseline'], { cwd: dest, encoding: 'utf8' });
  }
  return removed;
}

// Runs git in the project folder; returns the finished process (status null when git is not installed).
const git = (dir, argv) => spawnSync('git', argv, { cwd: dir, encoding: 'utf8' });

// git init + first commit. Returns 'ok', 'no-git' or 'failed'. Never throws.
function initRepo(dir, templateId) {
  if (git(dir, ['--version']).status !== 0) return 'no-git';
  if (git(dir, ['init', '-q']).status !== 0) return 'failed';
  git(dir, ['symbolic-ref', 'HEAD', 'refs/heads/main']); // branch "main" on every git version
  if (git(dir, ['add', '-A']).status !== 0) return 'failed';
  const has = (key) => git(dir, ['config', '--get', key]).stdout.trim() !== '';
  const identity = has('user.name') && has('user.email')
    ? []
    : ['-c', 'user.name=Vibecode', '-c', 'user.email=vibecode@localhost'];
  const commit = git(dir, [...identity, '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', `Tạo dự án từ mẫu ${templateId}`]);
  return commit.status === 0 ? 'ok' : 'failed';
}

const args = parseArgs(process.argv.slice(2));
const id = templateIdFromCode(args.code);
const available = listTemplates();
if (!available.includes(id)) {
  fail(`Không có mẫu "${id}". Các mẫu hiện có: ${available.join(', ')}.`);
}
if (!['nhanh', 'chi-tiet'].includes(args.mode)) fail(`Chế độ "${args.mode}" chưa đúng: dùng --mode nhanh hoặc --mode chi-tiet.`);
if (!args.name) fail('Thiếu tên thư mục dự án. Thêm --name <tên>, ví dụ --name todo-app.');
if (!SLUG.test(args.name)) {
  fail(`Tên "${args.name}" chưa đúng: dùng 1 đến 3 từ tiếng Anh viết thường, nối bằng dấu gạch ngang, không dấu (ví dụ todo-app).`);
}

const projectsDir = path.join(args.root, 'projects');
fs.mkdirSync(projectsDir, { recursive: true });
const slug = uniqueSlug(projectsDir, args.name);
const dest = path.join(projectsDir, slug);
const source = path.join(TEMPLATES, id);
const meta = JSON.parse(read(path.join(source, 'template.json')));
const code = `VIBECODE-3 | template:${id}`;

copyDir(source, dest);
renameProject(dest, slug, args.title);
if (args.mode === 'nhanh') stripModuleE2e(dest);
write(path.join(dest, 'project.json'), JSON.stringify(buildProjectJson(meta, id, code, args.mode), null, 2) + '\n');
fs.mkdirSync(path.join(dest, 'specs'), { recursive: true });
write(path.join(dest, 'specs/PLAN.md'), planText(meta));
const repo = initRepo(dest, id);

const shown = path.relative(args.root, dest) || dest;
console.log(`Đã tạo dự án "${slug}" từ mẫu "${meta.titleVi}" tại ${shown} (chế độ ${args.mode === 'nhanh' ? 'làm nhanh' : 'làm chi tiết'}).`);
if (slug !== args.name) console.log(`Tên "${args.name}" đã có người dùng, nên dự án mới tên là "${slug}".`);
if (repo === 'ok') console.log('Đã lưu bản đầu tiên bằng git (commit "Tạo dự án từ mẫu ' + id + '").');
else if (repo === 'no-git') console.log('Máy chưa cài git nên chưa lưu phiên bản được; cài git rồi nhờ Trưởng nhóm lưu sau.');
else console.log('Chưa tạo được kho git cho dự án (không ảnh hưởng việc chạy ứng dụng).');
console.log('Các bước tiếp theo:');
console.log(`  1. cd ${shown}`);
console.log('  2. sh start.sh   (lần đầu hơi lâu vì phải tải thư viện)');
if (meta.demo) console.log(`Tài khoản thử: tên đăng nhập ${meta.demo.username}, mật khẩu ${meta.demo.password}`);
