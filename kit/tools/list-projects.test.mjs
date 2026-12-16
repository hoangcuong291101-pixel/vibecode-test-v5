// Tests for list-projects.mjs. Run: node --test vibecode/kit/tools/list-projects.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'list-projects.mjs');
const HAS_GIT = spawnSync('git', ['--version']).status === 0;

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'list-projects-test-'));
  fs.mkdirSync(path.join(root, 'projects'));
  return root;
}

function run(root, ...extra) {
  const r = spawnSync('node', [SCRIPT, '--root', root, ...extra], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const FULL_PROJECT = {
  template: 'team-checklist',
  version: 2,
  cloud: {
    app: 'todo-app',
    db: 'todo-app-db',
    repo: 'u/todo-app',
    url: 'https://todo-app.example.workers.dev',
    status: 'online',
  },
  lastBackup: null,
};

const PLAN = `<!-- max-lines: 50 -->
# Kế hoạch

Trạng thái: dang-lam
Đang chờ: Bạn chốt giao diện màn hình chính nhé?

## Việc tiếp theo
- Làm tiếp trang cài đặt.

## Đang làm
- \`task-1\`: [x] test → [x] review test → [x] code
- \`task-2\`: [x] test → [x] review test → [x] code
- \`task-3\`: [x] test → [ ] review test → [ ] code
`;

function makeProject(root, slug, { project = FULL_PROJECT, plan, title, mtime } = {}) {
  const dir = path.join(root, 'projects', slug);
  fs.mkdirSync(path.join(dir, 'specs'), { recursive: true });
  if (project !== null) {
    fs.writeFileSync(path.join(dir, 'project.json'), JSON.stringify(project, null, 2));
  }
  if (plan) fs.writeFileSync(path.join(dir, 'specs/PLAN.md'), plan);
  if (title) {
    fs.mkdirSync(path.join(dir, 'web-app-frontend/core'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'web-app-frontend/core/app-config.ts'), `export const appName = '${title}';\n`);
  }
  if (mtime) {
    for (const f of ['project.json', 'specs/PLAN.md']) {
      if (fs.existsSync(path.join(dir, f))) fs.utimesSync(path.join(dir, f), mtime, mtime);
    }
  }
  return dir;
}

// path -> "mtimeMs:content" for every file and folder under dir
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const st = fs.statSync(p);
      out[p] = e.isDirectory() ? `dir:${st.mtimeMs}` : `${st.mtimeMs}:${fs.readFileSync(p, 'utf8')}`;
      if (e.isDirectory()) walk(p);
    }
  };
  walk(dir);
  return out;
}

test('0 projects prints "Chưa có dự án nào." and exits 0', () => {
  const root = makeRoot();
  const r = run(root);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Chưa có dự án nào\./);
  fs.rmSync(root, { recursive: true });
});

test('a bad --root exits 1 with a Vietnamese message', () => {
  const r = run(path.join(os.tmpdir(), 'list-projects-does-not-exist'));
  assert.equal(r.code, 1);
  assert.match(r.err, /--root/);
});

test('1 project shows the numbered line with name, version, doing, waiting, tasks and link', () => {
  const root = makeRoot();
  makeProject(root, 'todo-app', { plan: PLAN, title: 'Việc cần làm' });
  const r = run(root);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^1\. Việc cần làm \(todo-app\)/m);
  assert.match(r.out, /Phiên bản 2/);
  assert.match(r.out, /Đang làm: dang-lam · /);
  assert.match(r.out, /Đang chờ khách: Bạn chốt giao diện/);
  assert.match(r.out, /2\/3 việc xong/);
  assert.match(r.out, /đã lên mạng \(https:\/\/todo-app\.example\.workers\.dev\)/);
  assert.match(r.out, /không có git/);
  fs.rmSync(root, { recursive: true });
});

test('2 projects are ordered by the latest change; dot folders and non-kit folders are skipped', () => {
  const root = makeRoot();
  makeProject(root, 'old-one', { mtime: new Date('2026-01-01T00:00:00Z') });
  makeProject(root, 'new-one', { mtime: new Date('2026-06-01T00:00:00Z') });
  makeProject(root, '.da-xoa', {});
  makeProject(root, 'not-kit', { project: { notKit: true } });
  fs.mkdirSync(path.join(root, 'projects', 'no-project-json'));
  const r = run(root);
  assert.equal(r.code, 0, r.err);
  const lines = r.out.split('\n').filter((l) => /^\d+\. /.test(l));
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^1\. new-one \(new-one\)/);
  assert.match(lines[1], /^2\. old-one \(old-one\)/);
  fs.rmSync(root, { recursive: true });
});

test('missing specs/PLAN.md prints "(chưa ghi)" for doing and waiting', () => {
  const root = makeRoot();
  makeProject(root, 'bare', { project: { template: 'starter', version: 0, cloud: {} } });
  const r = run(root);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Phiên bản 0/);
  assert.match(r.out, /Đang làm: \(chưa ghi\)/);
  assert.match(r.out, /Đang chờ khách: \(chưa ghi\)/);
  assert.match(r.out, /chưa lên mạng/);
  fs.rmSync(root, { recursive: true });
});

test('uncommitted changes are reported (needs git)', { skip: !HAS_GIT }, () => {
  const root = makeRoot();
  const dir = makeProject(root, 'dirty-app', { plan: PLAN });
  const g = (...a) => spawnSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@localhost', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8' });
  g('init', '-q');
  g('add', '-A');
  assert.equal(g('commit', '-q', '-m', 'first').status, 0);
  let r = run(root);
  assert.match(r.out, /không có thay đổi chưa lưu, lưu lần cuối \d{2}\/\d{2}\/\d{4}/);
  fs.writeFileSync(path.join(dir, 'specs/PLAN.md'), PLAN + '\nmore\n');
  r = run(root);
  assert.match(r.out, /có thay đổi chưa lưu, lưu lần cuối/);
  const json = JSON.parse(run(root, '--json').out);
  assert.equal(json.projects[0].uncommitted, true);
  assert.equal(json.projects[0].hasGit, true);
  fs.rmSync(root, { recursive: true });
});

test('leftover flags produce a warning line and appear in --json', () => {
  const root = makeRoot();
  const dir = makeProject(root, 'flagged');
  fs.mkdirSync(path.join(dir, '.kit'));
  fs.writeFileSync(path.join(dir, '.kit/allow-deploy'), '');
  fs.writeFileSync(path.join(dir, '.kit/allow-test-edit'), '');
  fs.mkdirSync(path.join(root, '.kit'));
  fs.writeFileSync(path.join(root, '.kit/agent-running'), '');
  const r = run(root);
  assert.match(r.out, /Cảnh báo: .*\.kit\/agent-running/);
  assert.match(r.out, /Cảnh báo: .*projects\/flagged\/\.kit\/allow-deploy \(dự án flagged\)/);
  assert.match(r.out, /allow-test-edit/);
  const json = JSON.parse(run(root, '--json').out);
  assert.deepEqual(json.staleFlags.map((f) => f.path).sort(), ['.kit/agent-running', 'projects/flagged/.kit/allow-deploy', 'projects/flagged/.kit/allow-test-edit']);
  fs.rmSync(root, { recursive: true });
});

test('--json prints parseable JSON with English camelCase keys', () => {
  const root = makeRoot();
  makeProject(root, 'todo-app', { plan: PLAN, title: 'Việc cần làm' });
  const r = run(root, '--json');
  assert.equal(r.code, 0, r.err);
  const json = JSON.parse(r.out);
  assert.deepEqual(json.staleFlags, []);
  assert.equal(json.projects.length, 1);
  const p = json.projects[0];
  assert.equal(p.slug, 'todo-app');
  assert.equal(p.name, 'Việc cần làm');
  assert.equal(p.template, 'team-checklist');
  assert.equal(p.tasksDone, 2);
  assert.equal(p.tasksTotal, 3);
  assert.equal(p.online, true);
  assert.equal(p.hasGit, false);
  fs.rmSync(root, { recursive: true });
});

test('the tool changes no file', () => {
  const root = makeRoot();
  const dir = makeProject(root, 'todo-app', { plan: PLAN, title: 'Việc cần làm' });
  fs.mkdirSync(path.join(dir, '.kit'));
  fs.writeFileSync(path.join(dir, '.kit/allow-cleanup'), '');
  const before = snapshot(root);
  assert.equal(run(root).code, 0);
  assert.equal(run(root, '--json').code, 0);
  assert.deepEqual(snapshot(root), before);
  fs.rmSync(root, { recursive: true });
});
