// Tests for new-project.mjs. Run: node --test vibecode/kit/tools/new-project.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'new-project.mjs');
const CODE = 'VIBECODE-3 | template:team-checklist';

function makeRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'new-project-test-'));
}

function rmRoot(root) {
  fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}

function run(args, root) {
  const r = spawnSync('node', [SCRIPT, ...args, '--root', root], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const file = (root, slug, rel) => path.join(root, 'projects', slug, rel);

test('a valid code creates the project and exits 0', () => {
  const root = makeRoot();
  const r = run([CODE, '--name', 'todo-app'], root);
  assert.equal(r.code, 0, r.err);
  assert.ok(fs.existsSync(file(root, 'todo-app', 'package.json')));
  assert.ok(fs.existsSync(file(root, 'todo-app', 'backend/core/app.ts')));
  assert.ok(fs.existsSync(file(root, 'todo-app', 'web-app-frontend/core/App.tsx')));
  assert.match(r.out, /cd projects\/todo-app/);
  assert.match(r.out, /sh start\.sh/);
  assert.match(r.out, /demo123/);
  rmRoot(root);
});

test('the prefix tolerates extra spaces and any case', () => {
  const root = makeRoot();
  const r = run(['  vibecode - 3   |  Template : starter  ', '--name', 'my-app'], root);
  assert.equal(r.code, 0, r.err);
  assert.ok(fs.existsSync(file(root, 'my-app', 'package.json')));
  assert.ok(fs.existsSync(file(root, 'my-app', 'project.json')));
  rmRoot(root);
});

test('VIBECODE-2 and VIBECODE-1 are rejected with a Vietnamese sentence and nothing is created', () => {
  for (const code of ['VIBECODE-2 | recipe:todo | theme:soft', 'VIBECODE-1 | x']) {
    const root = makeRoot();
    const r = run([code, '--name', 'todo-app'], root);
    assert.equal(r.code, 1);
    assert.match(r.err, /chọn lại mẫu ở kit\/preview\/index\.html/);
    assert.ok(!fs.existsSync(path.join(root, 'projects', 'todo-app')));
    rmRoot(root);
  }
});

test('an unknown template lists the available templates', () => {
  const root = makeRoot();
  const r = run(['VIBECODE-3 | template:nope', '--name', 'todo-app'], root);
  assert.equal(r.code, 1);
  assert.match(r.err, /Không có mẫu "nope"/);
  assert.match(r.err, /starter/);
  assert.match(r.err, /team-checklist/);
  rmRoot(root);
});

test('a bad code format is rejected', () => {
  const root = makeRoot();
  const r = run(['hello world', '--name', 'todo-app'], root);
  assert.equal(r.code, 1);
  assert.match(r.err, /VIBECODE-3/);
  rmRoot(root);
});

test('a bad or missing slug is rejected', () => {
  for (const args of [['--name', 'Todo App'], ['--name', 'ứng-dụng'], ['--name', 'a-b-c-d'], ['--name', 'Todo'], ['--name', 'todo_app'], []]) {
    const root = makeRoot();
    const r = run([CODE, ...args], root);
    assert.equal(r.code, 1, `args ${args.join(' ')}`);
    assert.ok(!fs.existsSync(path.join(root, 'projects')) || fs.readdirSync(path.join(root, 'projects')).length === 0);
    rmRoot(root);
  }
});

test('an existing slug gets -2, then -3, and the final name is printed', () => {
  const root = makeRoot();
  assert.equal(run([CODE, '--name', 'todo-app'], root).code, 0);
  const second = run([CODE, '--name', 'todo-app'], root);
  assert.equal(second.code, 0, second.err);
  assert.match(second.out, /"todo-app-2"/);
  assert.ok(fs.existsSync(file(root, 'todo-app-2', 'package.json')));
  const third = run([CODE, '--name', 'todo-app'], root);
  assert.match(third.out, /"todo-app-3"/);
  assert.ok(fs.existsSync(file(root, 'todo-app-3', 'package.json')));
  rmRoot(root);
});

test('template.json, node_modules, .wrangler, dist, test-results, .kit and .DS_Store are not copied', () => {
  const root = makeRoot();
  const tplDir = path.join(path.dirname(SCRIPT), '..', 'templates', 'team-checklist');
  const tempFiles = [
    path.join(tplDir, '.DS_Store'),
    path.join(tplDir, '.kit', 'probe'),
  ];
  fs.mkdirSync(path.join(tplDir, '.kit'), { recursive: true });
  fs.writeFileSync(tempFiles[0], 'ds');
  fs.writeFileSync(tempFiles[1], 'probe');
  try {
    assert.equal(run([CODE, '--name', 'todo-app'], root).code, 0);
    assert.ok(!fs.existsSync(file(root, 'todo-app', 'template.json')));
    for (const dir of [
      'node_modules',
      'backend/node_modules',
      'web-app-frontend/node_modules',
      '.wrangler',
      'backend/.wrangler',
      'dist',
      'web-app-frontend/dist',
      'test-results',
      '.kit',
      '.DS_Store',
    ]) {
      assert.ok(!fs.existsSync(file(root, 'todo-app', dir)), dir);
    }
  } finally {
    fs.rmSync(tempFiles[0], { force: true });
    fs.rmSync(path.join(tplDir, '.kit'), { recursive: true, force: true });
    rmRoot(root);
  }
});

test('package.json and backend/wrangler.jsonc names are rewritten to the slug', () => {
  const root = makeRoot();
  assert.equal(run([CODE, '--name', 'my-todos'], root).code, 0);
  assert.equal(JSON.parse(fs.readFileSync(file(root, 'my-todos', 'package.json'), 'utf8')).name, 'my-todos');
  const wrangler = fs.readFileSync(file(root, 'my-todos', 'backend/wrangler.jsonc'), 'utf8');
  assert.match(wrangler, /"name": "my-todos"/);
  assert.match(wrangler, /"database_name": "my-todos-db"/);
  assert.doesNotMatch(wrangler, /vibecode-team-checklist/);
  assert.equal(JSON.parse(fs.readFileSync(file(root, 'my-todos', 'package-lock.json'), 'utf8')).name, 'my-todos');
  // The template's Vietnamese app name is kept by default.
  assert.match(fs.readFileSync(file(root, 'my-todos', 'web-app-frontend/core/app-config.ts'), 'utf8'), /appName = 'Việc nhóm'/);
  rmRoot(root);
});

test('--title changes the app name in the UI', () => {
  const root = makeRoot();
  assert.equal(run([CODE, '--name', 'shop', '--title', "Cửa hàng 'Hoa'"], root).code, 0);
  assert.match(fs.readFileSync(file(root, 'shop', 'web-app-frontend/core/app-config.ts'), 'utf8'), /appName = 'Cửa hàng \\'Hoa\\'';/);
  assert.match(fs.readFileSync(file(root, 'shop', 'web-app-frontend/index.html'), 'utf8'), /<title>Cửa hàng 'Hoa'<\/title>/);
  rmRoot(root);
});

test('project.json and specs/PLAN.md are written without a duplicate status file', () => {
  const root = makeRoot();
  assert.equal(run([CODE, '--name', 'todo-app'], root).code, 0);
  assert.ok(!fs.existsSync(path.join(file(root, 'todo-app', 'docs'), 'STATUS.md')));
  const projectJson = JSON.parse(fs.readFileSync(file(root, 'todo-app', 'project.json'), 'utf8'));
  assert.equal(projectJson.template, 'team-checklist');
  assert.equal(projectJson.templateTitleVi, 'Checklist công việc nhóm');
  assert.equal(projectJson.code, 'VIBECODE-3 | template:team-checklist');
  assert.equal(projectJson.version, 0);
  assert.deepEqual(projectJson.cloud, { app: null, db: null, repo: null, url: null, status: null });
  assert.equal(projectJson.lastBackup, null);

  const plan = fs.readFileSync(file(root, 'todo-app', 'specs/PLAN.md'), 'utf8');
  assert.match(plan, /^# Kế hoạch/m);
  assert.match(plan, /^Trạng thái: xong/m);
  assert.match(plan, /^Đang chờ: –/m);
  assert.match(plan, /## Việc tiếp theo/);
  assert.match(plan, /## Đang làm/);
  rmRoot(root);
});

test('preview/ of the template is not copied', () => {
  const root = makeRoot();
  const previewDir = path.join(path.dirname(SCRIPT), '..', 'templates', 'team-checklist', 'preview');
  const probe = path.join(previewDir, '__probe.html');
  fs.mkdirSync(previewDir, { recursive: true });
  fs.writeFileSync(probe, '<p>probe</p>');
  try {
    assert.equal(run([CODE, '--name', 'todo-app'], root).code, 0);
    assert.ok(!fs.existsSync(file(root, 'todo-app', 'preview')));
  } finally {
    fs.rmSync(probe, { force: true });
    rmRoot(root);
  }
});

test('starter is an empty project: no demo account line', () => {
  const root = makeRoot();
  const r = run(['VIBECODE-3 | template:starter', '--name', 'blank'], root);
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /Tài khoản thử/);
  assert.ok(!fs.existsSync(file(root, 'blank', 'preview')));
  assert.ok(fs.existsSync(file(root, 'blank', 'project.json')));
  assert.ok(fs.existsSync(file(root, 'blank', 'specs/PLAN.md')));
  rmRoot(root);
});

test('--modules is rejected as an unknown option', () => {
  const root = makeRoot();
  const r = run(['VIBECODE-3 | template:starter', '--name', 'bad-one', '--modules', 'auth'], root);
  assert.equal(r.code, 1);
  assert.match(r.err, /Không hiểu tuỳ chọn --modules/);
  assert.ok(!fs.existsSync(file(root, 'bad-one', 'package.json')));
  rmRoot(root);
});

test('the new project is a git repo with exactly one commit and a clean working tree', (t) => {
  if (spawnSync('git', ['--version']).status !== 0) return t.skip('git is not installed');
  const root = makeRoot();
  const r = run([CODE, '--name', 'todo-app'], root);
  assert.equal(r.code, 0, r.err);
  const dir = path.join(root, 'projects', 'todo-app');
  const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
  assert.ok(fs.existsSync(path.join(dir, '.git')));
  assert.equal(git('rev-list', '--count', 'HEAD').stdout.trim(), '1');
  assert.equal(git('log', '-1', '--format=%s').stdout.trim(), 'Tạo dự án từ mẫu team-checklist');
  assert.equal(git('status', '--porcelain').stdout.trim(), '');
  assert.equal(git('branch', '--show-current').stdout.trim(), 'main');
  assert.match(r.out, /Đã lưu bản đầu tiên/);
  rmRoot(root);
});

test('without git the project is still created and one Vietnamese line says so', () => {
  const root = makeRoot();
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'no-git-path-'));
  const r = spawnSync(process.execPath, [SCRIPT, CODE, '--name', 'todo-app', '--root', root], {
    encoding: 'utf8',
    env: { ...process.env, PATH: empty },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(file(root, 'todo-app', 'package.json')));
  assert.ok(!fs.existsSync(file(root, 'todo-app', '.git')));
  assert.match(r.stdout, /Máy chưa cài git/);
  rmRoot(root);
  fs.rmSync(empty, { recursive: true });
});

const findE2e = (dir) => {
  const out = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.e2e.ts')) out.push(path.relative(dir, p));
    }
  };
  walk(dir);
  return out;
};

test('default mode nhanh drops module e2e tests, keeps the smoke test, refreshes the baseline', () => {
  const root = makeRoot();
  const r = run([CODE, '--name', 'fast-app'], root);
  assert.equal(r.code, 0, r.err);
  const dir = path.join(root, 'projects', 'fast-app');
  assert.deepEqual(findE2e(dir), [path.join('tests', 'smoke.e2e.ts')]);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).mode, 'nhanh');
  const check = spawnSync('node', ['tooling/check-tests.mjs'], { cwd: dir, encoding: 'utf8' });
  assert.doesNotMatch(check.stderr, /Test count decreased/);
  rmRoot(root);
});

test('--mode chi-tiet keeps every e2e test; a bad mode is rejected', () => {
  const root = makeRoot();
  const r = run([CODE, '--name', 'full-app', '--mode', 'chi-tiet'], root);
  assert.equal(r.code, 0, r.err);
  const dir = path.join(root, 'projects', 'full-app');
  assert.ok(findE2e(dir).length > 1);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).mode, 'chi-tiet');
  const bad = run([CODE, '--name', 'x-app', '--mode', 'ultra'], root);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /--mode nhanh hoặc --mode chi-tiet/);
  rmRoot(root);
});
