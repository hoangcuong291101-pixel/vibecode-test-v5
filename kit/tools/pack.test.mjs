import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'pack.mjs');

function makeTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

test('pack copies vibecode and excludes node_modules, .wrangler, dist, test-results, .kit, .DS_Store', () => {
  const tmp = makeTmp('pack-test-');
  const src = path.join(tmp, 'vibecode');
  const out = path.join(tmp, 'out-pack');

  // Included files
  writeFile(path.join(src, 'AGENTS.md'), '# Agents\n');
  writeFile(path.join(src, 'kit/templates/starter/README.md'), '# Starter\n');
  writeFile(path.join(src, 'kit/templates/starter/backend/core/app.ts'), 'export default {};\n');

  // Excluded files & dirs at various depths
  writeFile(path.join(src, '.DS_Store'), 'junk');
  writeFile(path.join(src, 'kit/templates/starter/.DS_Store'), 'junk');
  writeFile(path.join(src, 'kit/templates/starter/node_modules/pkg/index.js'), 'module.exports = 1;');
  writeFile(path.join(src, 'kit/templates/starter/backend/.wrangler/state/db.sqlite'), 'sqlite');
  writeFile(path.join(src, 'kit/templates/starter/web-app-frontend/dist/index.html'), '<html></html>');
  writeFile(path.join(src, 'kit/templates/starter/test-results/report.json'), '{}');
  writeFile(path.join(src, 'kit/templates/starter/.kit/allow-test-edit'), '1');

  const res = spawnSync(process.execPath, [SCRIPT, '--src', src, '--out', out], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);

  // Included
  assert.equal(fs.existsSync(path.join(out, 'AGENTS.md')), true);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/README.md')), true);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/backend/core/app.ts')), true);

  // Excluded
  assert.equal(fs.existsSync(path.join(out, '.DS_Store')), false);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/.DS_Store')), false);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/node_modules')), false);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/backend/.wrangler')), false);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/web-app-frontend/dist')), false);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/test-results')), false);
  assert.equal(fs.existsSync(path.join(out, 'kit/templates/starter/.kit')), false);
});

test('pack rejects --out inside --src', () => {
  const tmp = makeTmp('pack-bad-');
  const src = path.join(tmp, 'vibecode');
  const out = path.join(src, 'nested-out');
  writeFile(path.join(src, 'AGENTS.md'), '# Agents\n');

  const res = spawnSync(process.execPath, [SCRIPT, '--src', src, '--out', out], { encoding: 'utf8' });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /không được nằm trong/);
});
