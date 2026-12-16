import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'sync-shared.mjs');

function makeTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function createSharedFixture(root) {
  const shared = path.join(root, 'shared');
  // root/
  writeFile(path.join(shared, 'root/start.sh'), '#!/bin/sh\necho start\n');
  writeFile(path.join(shared, 'root/.gitignore'), 'node_modules/\n');
  // template-owned files placed in root/ or core/ must NOT overwrite target
  writeFile(path.join(shared, 'root/README.md'), 'shared readme should not overwrite');
  writeFile(path.join(shared, 'root/package.json'), '{"name":"shared-should-not-overwrite"}');

  // tooling/ (with *.test.mjs and fixtures/ that must be excluded)
  writeFile(path.join(shared, 'tooling/check-shared.mjs'), '// check-shared\n');
  writeFile(path.join(shared, 'tooling/check-shared.test.mjs'), '// test file must not be copied\n');
  writeFile(path.join(shared, 'tooling/fixtures/sample.txt'), 'fixture must not be copied\n');

  // tests/
  writeFile(path.join(shared, 'tests/smoke.e2e.ts'), '// smoke\n');

  // backend/core/ & web-app-frontend/core/
  writeFile(path.join(shared, 'backend/core/errors.ts'), 'export class AppError {}\n');
  writeFile(path.join(shared, 'backend/core/app.ts'), '// template-owned app.ts\n');
  writeFile(path.join(shared, 'web-app-frontend/core/api/client.ts'), 'export const api = {};\n');
  writeFile(path.join(shared, 'web-app-frontend/core/App.tsx'), '// template-owned App.tsx\n');
  writeFile(path.join(shared, 'web-app-frontend/core/styles/theme.css'), '/* template-owned theme */\n');

  // shared module: auth
  writeFile(path.join(shared, 'backend/modules/auth/SPEC.md'), '# auth: Đăng nhập\nneeds: -\n');
  writeFile(path.join(shared, 'backend/modules/auth/index.ts'), 'export const auth = 1;\n');
  writeFile(path.join(shared, 'web-app-frontend/modules/auth/index.ts'), 'export const AuthScreen = () => null;\n');
  writeFile(path.join(shared, 'backend/db/migrations/0001_auth-users.sql'), 'CREATE TABLE users (id INT);\n');

  // shared module: account (needs: auth)
  writeFile(path.join(shared, 'backend/modules/account/SPEC.md'), '# account: Tài khoản\nneeds: auth\n');
  writeFile(path.join(shared, 'backend/modules/account/index.ts'), 'export const account = 1;\n');
  writeFile(path.join(shared, 'backend/db/migrations/0002_account-profile.sql'), 'CREATE TABLE profiles (id INT);\n');

  return shared;
}

test('sync-shared --add core copies core files, excludes tooling tests/fixtures, preserves template-owned files, writes lock', () => {
  const tmp = makeTmp('sync-shared-core-');
  const shared = createSharedFixture(tmp);
  const project = path.join(tmp, 'project');
  writeFile(path.join(project, 'README.md'), '# My App\n');
  writeFile(path.join(project, 'package.json'), '{"name":"my-app"}\n');
  writeFile(path.join(project, 'backend/core/app.ts'), '// custom app\n');
  writeFile(path.join(project, 'web-app-frontend/core/App.tsx'), '// custom App\n');
  writeFile(path.join(project, 'web-app-frontend/core/styles/theme.css'), '/* custom theme */\n');

  const res = spawnSync(process.execPath, [SCRIPT, '--add', 'core', '--to', project, '--source', shared], {
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, res.stderr);

  // Copied files
  assert.equal(fs.existsSync(path.join(project, 'start.sh')), true);
  assert.equal(fs.existsSync(path.join(project, 'tooling/check-shared.mjs')), true);
  assert.equal(fs.existsSync(path.join(project, 'tests/smoke.e2e.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/core/errors.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'web-app-frontend/core/api/client.ts')), true);

  // Excluded tooling tests & fixtures
  assert.equal(fs.existsSync(path.join(project, 'tooling/check-shared.test.mjs')), false);
  assert.equal(fs.existsSync(path.join(project, 'tooling/fixtures/sample.txt')), false);

  // Template-owned files were NOT overwritten
  assert.equal(fs.readFileSync(path.join(project, 'README.md'), 'utf8'), '# My App\n');
  assert.equal(fs.readFileSync(path.join(project, 'package.json'), 'utf8'), '{"name":"my-app"}\n');
  assert.equal(fs.readFileSync(path.join(project, 'backend/core/app.ts'), 'utf8'), '// custom app\n');
  assert.equal(fs.readFileSync(path.join(project, 'web-app-frontend/core/App.tsx'), 'utf8'), '// custom App\n');
  assert.equal(fs.readFileSync(path.join(project, 'web-app-frontend/core/styles/theme.css'), 'utf8'), '/* custom theme */\n');

  // Lock file exists and passes --check
  const lock = JSON.parse(fs.readFileSync(path.join(project, 'shared.lock.json'), 'utf8'));
  assert.deepEqual(lock.items, ['core']);
  assert.equal(lock.files['README.md'], undefined);
  assert.equal(lock.files['backend/core/app.ts'], undefined);
  assert.ok(lock.files['backend/core/errors.ts']);

  const chk = spawnSync(process.execPath, [SCRIPT, '--check', '--to', project, '--source', shared], {
    encoding: 'utf8',
  });
  assert.equal(chk.status, 0, chk.stderr);
});

test('sync-shared --add resolves transitive needs, copies migrations, and --write syncs updates from shared', () => {
  const tmp = makeTmp('sync-shared-mod-');
  const shared = createSharedFixture(tmp);
  const project = path.join(tmp, 'project');
  fs.mkdirSync(project, { recursive: true });

  // Add account -> should also pull auth (via needs: auth)
  const res = spawnSync(process.execPath, [SCRIPT, '--add', 'core,account', '--to', project, '--source', shared], {
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.existsSync(path.join(project, 'backend/modules/auth/index.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/modules/account/index.ts')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/db/migrations/0001_auth-users.sql')), true);
  assert.equal(fs.existsSync(path.join(project, 'backend/db/migrations/0002_account-profile.sql')), true);

  // Modify shared source -> --check fails -> --write fixes
  writeFile(path.join(shared, 'backend/modules/auth/index.ts'), 'export const auth = 2;\n');
  const chkFail = spawnSync(process.execPath, [SCRIPT, '--check', '--to', project, '--source', shared], {
    encoding: 'utf8',
  });
  assert.equal(chkFail.status, 1);

  const wr = spawnSync(process.execPath, [SCRIPT, '--write', '--to', project, '--source', shared], {
    encoding: 'utf8',
  });
  assert.equal(wr.status, 0, wr.stderr);
  assert.equal(fs.readFileSync(path.join(project, 'backend/modules/auth/index.ts'), 'utf8'), 'export const auth = 2;\n');

  const chkOk = spawnSync(process.execPath, [SCRIPT, '--check', '--to', project, '--source', shared], {
    encoding: 'utf8',
  });
  assert.equal(chkOk.status, 0, chkOk.stderr);
});

test('sync-shared --check --all checks all templates in templates dir', () => {
  const tmp = makeTmp('sync-shared-all-');
  const shared = createSharedFixture(tmp);
  const templatesDir = path.join(tmp, 'templates');
  const t1 = path.join(templatesDir, 't1');
  const t2 = path.join(templatesDir, 't2');
  fs.mkdirSync(t1, { recursive: true });
  fs.mkdirSync(t2, { recursive: true });

  spawnSync(process.execPath, [SCRIPT, '--add', 'core', '--to', t1, '--source', shared], { encoding: 'utf8' });
  spawnSync(process.execPath, [SCRIPT, '--add', 'core,auth', '--to', t2, '--source', shared], { encoding: 'utf8' });

  const ok = spawnSync(
    process.execPath,
    [SCRIPT, '--check', '--all', '--templates', templatesDir, '--source', shared],
    { encoding: 'utf8' }
  );
  assert.equal(ok.status, 0, ok.stderr);

  // Drift in t2
  fs.appendFileSync(path.join(t2, 'backend/core/errors.ts'), '// edited\n');
  const fail = spawnSync(
    process.execPath,
    [SCRIPT, '--check', '--all', '--templates', templatesDir, '--source', shared],
    { encoding: 'utf8' }
  );
  assert.equal(fail.status, 1);
  assert.match(fail.stderr, /t2/);
});
