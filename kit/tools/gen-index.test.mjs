import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'gen-index.mjs');

function makeTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

function createKitFixture(kitDir) {
  // shared modules
  writeFile(path.join(kitDir, 'shared/backend/core/errors.ts'), 'export class E {}\n');
  writeFile(path.join(kitDir, 'shared/backend/modules/auth/SPEC.md'), '# auth: Đăng nhập và phiên\nneeds: -\n');
  writeFile(
    path.join(kitDir, 'shared/backend/modules/notifications/SPEC.md'),
    '# notifications: Thông báo trong ứng dụng\nneeds: auth\n'
  );

  // template 1: starter (new structure, no modules)
  writeFile(
    path.join(kitDir, 'templates/starter/template.json'),
    JSON.stringify({
      id: 'starter',
      titleVi: 'Dự án trống',
      descVi: 'Khung trống',
      featuresVi: ['Trang chủ'],
      chipsVi: ['Trống'],
    })
  );
  writeFile(
    path.join(kitDir, 'templates/starter/shared.lock.json'),
    JSON.stringify({ version: 1, items: ['core'], files: {} })
  );

  // template 2: team-checklist (new structure)
  writeFile(
    path.join(kitDir, 'templates/team-checklist/template.json'),
    JSON.stringify({
      id: 'team-checklist',
      titleVi: 'Checklist nhóm',
      descVi: 'Giao việc trong nhóm',
      featuresVi: ['Giao việc'],
      chipsVi: ['Nhóm'],
      demo: { username: 'demo', password: 'demo123' },
    })
  );
  writeFile(
    path.join(kitDir, 'templates/team-checklist/shared.lock.json'),
    JSON.stringify({ version: 1, items: ['core', 'auth', 'notifications'], files: {} })
  );
  writeFile(
    path.join(kitDir, 'templates/team-checklist/backend/modules/tasks/SPEC.md'),
    '# tasks: Quản lý công việc\nneeds: auth\n'
  );
  writeFile(path.join(kitDir, 'templates/team-checklist/web-app-frontend/modules/tasks/index.ts'), 'export {};\n');
  writeFile(
    path.join(kitDir, 'templates/team-checklist/backend/submodules/tasks--notifications/SPEC.md'),
    '# tasks--notifications: Thông báo khi giao việc\nneeds: tasks, notifications\n'
  );

  // template 3: legacy (chưa chuyển sang backend/modules/, chỉ có template.json)
  writeFile(
    path.join(kitDir, 'templates/legacy-app/template.json'),
    JSON.stringify({
      id: 'legacy-app',
      titleVi: 'Mẫu cũ',
      descVi: 'Chưa chuyển cấu trúc',
      modules: ['auth', 'ledger'],
    })
  );
}

test('gen-index generates shared/INDEX.md, templates/INDEX.md, preview/catalog.js and --check verifies them', () => {
  const tmp = makeTmp('gen-index-');
  const kitDir = path.join(tmp, 'kit');
  createKitFixture(kitDir);

  // Before generating, --check must fail (exit 1)
  const checkBefore = spawnSync(process.execPath, [SCRIPT, '--check', '--kit', kitDir], { encoding: 'utf8' });
  assert.equal(checkBefore.status, 1);

  // Generate
  const gen = spawnSync(process.execPath, [SCRIPT, '--kit', kitDir], { encoding: 'utf8' });
  assert.equal(gen.status, 0, gen.stderr);

  // Verify shared/INDEX.md
  const sharedIndex = fs.readFileSync(path.join(kitDir, 'shared/INDEX.md'), 'utf8');
  assert.match(sharedIndex, /`core`/);
  assert.match(sharedIndex, /`auth` \| Đăng nhập và phiên \| — \| starter, team-checklist, legacy-app|team-checklist/);
  assert.match(sharedIndex, /`notifications` \| Thông báo trong ứng dụng \| auth \| team-checklist/);

  // Verify templates/INDEX.md
  const templatesIndex = fs.readFileSync(path.join(kitDir, 'templates/INDEX.md'), 'utf8');
  assert.match(templatesIndex, /## `starter` — Dự án trống/);
  assert.match(templatesIndex, /## `team-checklist` — Checklist nhóm/);
  assert.match(templatesIndex, /`tasks` \| BE\+FE \| Quản lý công việc \| auth/);
  assert.match(templatesIndex, /`tasks--notifications`/);
  assert.match(templatesIndex, /## `legacy-app` — Mẫu cũ/);
  assert.match(templatesIndex, /`ledger`/);

  // Verify preview/catalog.js
  const catalogRaw = fs.readFileSync(path.join(kitDir, 'preview/catalog.js'), 'utf8');
  assert.match(catalogRaw, /^\/\/ Template catalog/);
  const jsonStr = catalogRaw.replace(/^[\s\S]*?window\.VIBE_CATALOG\s*=\s*/, '').replace(/;\s*$/, '');
  const catalog = JSON.parse(jsonStr);
  assert.equal(catalog.templates.length, 3);
  assert.equal(catalog.templates[0].id, 'starter');
  assert.equal(catalog.templates[0].hasAuth, false);
  assert.equal(catalog.templates[0].pages[0].file, 'pages/starter/home.html');
  assert.equal(catalog.templates[1].id, 'team-checklist');
  assert.equal(catalog.templates[1].hasAuth, true);
  assert.equal(catalog.templates[1].code, 'VIBECODE-3 | template:team-checklist');

  // Now --check must pass (exit 0)
  const checkAfter = spawnSync(process.execPath, [SCRIPT, '--check', '--kit', kitDir], { encoding: 'utf8' });
  assert.equal(checkAfter.status, 0, checkAfter.stderr);

  // Modify one generated file -> --check fails again
  fs.appendFileSync(path.join(kitDir, 'templates/INDEX.md'), '\n<!-- stale -->\n');
  const checkStale = spawnSync(process.execPath, [SCRIPT, '--check', '--kit', kitDir], { encoding: 'utf8' });
  assert.equal(checkStale.status, 1);
  assert.match(checkStale.stderr, /templates\/INDEX\.md/);
});
