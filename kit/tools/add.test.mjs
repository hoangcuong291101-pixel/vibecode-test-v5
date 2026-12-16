import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'add.mjs');

function makeTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

test('add --from shared delegates to sync-shared logic', () => {
  const tmp = makeTmp('add-shared-');
  const shared = path.join(tmp, 'shared');
  const project = path.join(tmp, 'project');
  fs.mkdirSync(project, { recursive: true });

  writeFile(path.join(shared, 'backend/core/errors.ts'), 'export class E {}\n');
  writeFile(path.join(shared, 'backend/modules/auth/SPEC.md'), '# auth: Auth\nneeds: -\n');
  writeFile(path.join(shared, 'backend/modules/auth/index.ts'), 'export const auth = 1;\n');
  writeFile(path.join(shared, 'web-app-frontend/modules/auth/index.ts'), 'export const Auth = 1;\n');
  writeFile(path.join(shared, 'backend/db/migrations/0001_auth-init.sql'), 'CREATE TABLE u (id INT);\n');

  const res = spawnSync(
    process.execPath,
    [SCRIPT, '--from', 'shared', '--module', 'auth', '--to', project, '--shared', shared],
    { encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.existsSync(path.join(project, 'backend/modules/auth/index.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/modules/auth/index.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/db/migrations/0001_auth-init.sql')), true);
  assert.equal(fs.existsSync(path.join(project, 'shared.lock.json')), true);
});

test('add --from <template> copies module 2 sides, tests, renumbers migrations from 0100, syncs deps, copies submodules when both ends exist, and reports missing needs', () => {
  const tmp = makeTmp('add-tpl-');
  const templates = path.join(tmp, 'templates');
  const srcTpl = path.join(templates, 'team-checklist');
  const project = path.join(tmp, 'project');

  // Source template setup
  writeFile(
    path.join(srcTpl, 'backend/package.json'),
    JSON.stringify({ name: 'be', dependencies: { zod: '^3.23.0', hono: '^4.0.0' } }, null, 2)
  );
  writeFile(
    path.join(srcTpl, 'web-app-frontend/package.json'),
    JSON.stringify({ name: 'fe', dependencies: { '@dnd-kit/core': '^6.1.0', react: '^19.0.0' } }, null, 2)
  );
  writeFile(
    path.join(srcTpl, 'backend/modules/tasks/SPEC.md'),
    '# tasks: Quản lý việc\nneeds: auth, notifications\n'
  );
  writeFile(
    path.join(srcTpl, 'backend/modules/tasks/tasks.schema.ts'),
    "import { z } from 'zod';\nexport const S = z.object({});\n"
  );
  writeFile(path.join(srcTpl, 'backend/modules/tasks/tests/tasks.test.ts'), '// R1 test\n');
  writeFile(
    path.join(srcTpl, 'web-app-frontend/modules/tasks/screens/Board.tsx'),
    "import { DndContext } from '@dnd-kit/core';\nexport const Board = () => null;\n"
  );
  writeFile(path.join(srcTpl, 'web-app-frontend/modules/tasks/tests/board.e2e.ts'), '// e2e\n');
  writeFile(path.join(srcTpl, 'backend/db/migrations/0105_tasks-init.sql'), 'CREATE TABLE tasks (id INT);\n');
  writeFile(path.join(srcTpl, 'backend/db/migrations/0106_tasks-labels.sql'), 'CREATE TABLE labels (id INT);\n');

  // Submodule tasks--notifications in source template
  writeFile(path.join(srcTpl, 'backend/submodules/tasks--notifications/index.ts'), 'export const hook = 1;\n');
  writeFile(path.join(srcTpl, 'web-app-frontend/submodules/tasks--notifications/index.ts'), 'export const ui = 1;\n');

  // Target project already has 0100_existing.sql and notifications module (but NOT auth)
  writeFile(path.join(project, 'backend/package.json'), JSON.stringify({ name: 'be', dependencies: {} }, null, 2));
  writeFile(
    path.join(project, 'web-app-frontend/package.json'),
    JSON.stringify({ name: 'fe', dependencies: {} }, null, 2)
  );
  writeFile(path.join(project, 'backend/db/migrations/0100_existing-init.sql'), 'CREATE TABLE ex (id INT);\n');
  writeFile(path.join(project, 'backend/modules/notifications/index.ts'), 'export const n = 1;\n');

  const res = spawnSync(
    process.execPath,
    [SCRIPT, '--from', 'team-checklist', '--module', 'tasks', '--to', project, '--templates', templates],
    { encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);

  // Module files & tests copied on both sides
  assert.equal(fs.existsSync(path.join(project, 'backend/modules/tasks/tasks.schema.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/modules/tasks/tests/tasks.test.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/modules/tasks/screens/Board.tsx')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/modules/tasks/tests/board.e2e.ts')), true);

  // Migrations renumbered after 0100 -> 0101, 0102
  assert.equal(fs.existsSync(path.join(project, 'backend/db/migrations/0101_tasks-init.sql')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/db/migrations/0102_tasks-labels.sql')), true);

  // Submodule copied because both tasks and notifications exist at target
  assert.equal(fs.existsSync(path.join(project, 'backend/submodules/tasks--notifications/index.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/submodules/tasks--notifications/index.ts')), true);

  // Dependencies added to right package.json (zod in backend, @dnd-kit/core in web-app-frontend; hono/react not imported by module so not added)
  const destBePkg = JSON.parse(fs.readFileSync(path.join(project, 'backend/package.json'), 'utf8'));
  const destFePkg = JSON.parse(fs.readFileSync(path.join(project, 'web-app-frontend/package.json'), 'utf8'));
  assert.equal(destBePkg.dependencies.zod, '^3.23.0');
  assert.equal(destBePkg.dependencies.hono, undefined);
  assert.equal(destFePkg.dependencies['@dnd-kit/core'], '^6.1.0');
  assert.equal(destFePkg.dependencies.react, undefined);

  // Missing needs & wiring hints reported
  assert.match(res.stderr, /tasks -> auth/);
  assert.match(res.stdout, /backend\/core\/app\.ts/);
  assert.match(res.stdout, /web-app-frontend\/core\/App\.tsx/);
  assert.match(res.stdout, /routes\.ts/);
  assert.match(res.stdout, /nav\.ts/);
});

test('add --from <template> into a fast-mode project (project.json mode nhanh) skips module e2e tests', () => {
  const tmp = makeTmp('add-fast-');
  const srcTpl = path.join(tmp, 'templates', 'team-checklist');
  const project = path.join(tmp, 'project');
  writeFile(path.join(srcTpl, 'backend/modules/tasks/tests/tasks.test.ts'), '// R1 test\n');
  writeFile(path.join(srcTpl, 'web-app-frontend/modules/tasks/tests/board.test.ts'), '// unit\n');
  writeFile(path.join(srcTpl, 'web-app-frontend/modules/tasks/tests/board.e2e.ts'), '// e2e\n');
  writeFile(path.join(project, 'project.json'), JSON.stringify({ mode: 'nhanh' }));
  writeFile(path.join(project, 'backend/db/migrations/0100_existing-init.sql'), 'CREATE TABLE ex (id INT);\n');

  const res = spawnSync(
    process.execPath,
    [SCRIPT, '--from', 'team-checklist', '--module', 'tasks', '--to', project, '--templates', path.join(tmp, 'templates')],
    { encoding: 'utf8' }
  );
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.existsSync(path.join(project, 'backend/modules/tasks/tests/tasks.test.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/modules/tasks/tests/board.test.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/modules/tasks/tests/board.e2e.ts')), false);
  fs.rmSync(tmp, { recursive: true, force: true });
});
