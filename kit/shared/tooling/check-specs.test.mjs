// Tests for check-specs.mjs (traceability only: R/U <-> tests, routes <-> DESIGN/sketch, API <-> tests)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkSpecs } from './check-specs.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'check-specs.mjs');
const VALID = path.join(DIR, 'fixtures', 'specs-valid');
const INVALID = path.join(DIR, 'fixtures', 'specs-invalid');

test('checkSpecs passes on valid fixture', () => {
  const res = checkSpecs(VALID);
  assert.equal(res.ok, true, res.errors.join('\n'));

  const cli = spawnSync(process.execPath, [SCRIPT, VALID], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
});

test('checkSpecs catches broken sketch, route mismatch, R/U <-> test mismatch, API route without test', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-specs-invalid-'));
  fs.cpSync(INVALID, tmp, { recursive: true });
  const design = path.join(tmp, 'specs/DESIGN.md');
  fs.writeFileSync(design, fs.readFileSync(design, 'utf8').replace('<sketch>', '[missing.html](../sketch/missing.html)'));
  const res = checkSpecs(tmp);
  assert.equal(res.ok, false);
  const joined = res.errors.join('\n');

  assert.match(joined, /sketch page "\.\.\/sketch\/missing\.html" for route "\/" does not exist/);
  assert.match(joined, /route "\/extra" is missing from specs\/DESIGN\.md/);
  assert.match(joined, /references unknown rule code "R99"/);
  assert.match(joined, /rule "R2" in SPEC\.md has no test name containing "R2"/);
  assert.match(joined, /route DELETE \/api\/notes\/:id has no matching call in tests\//);

  const cli = spawnSync(process.execPath, [SCRIPT, tmp], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
});

test('checkSpecs no longer enforces spec format (line limits, headings, PLAN status, needs:)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-specs-format-'));
  fs.cpSync(VALID, tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, 'specs/SPEC.md'), ['# App', '', '## Lịch sử', ...Array(80).fill('| x | y | z |')].join('\n'));
  fs.writeFileSync(path.join(tmp, 'specs/PLAN.md'), 'Trạng thái: tuy-y\n');
  fs.writeFileSync(path.join(tmp, 'specs/CHANGES.md'), 'x\n');
  const res = checkSpecs(tmp);
  assert.equal(res.ok, true, res.errors.join('\n'));
});

test('checkSpecs in fast mode (project.json mode nhanh) skips U<n> coverage but still requires R<n>', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-specs-fast-'));
  fs.cpSync(INVALID, tmp, { recursive: true });
  const mod = path.join(tmp, 'web-app-frontend/modules/fast-ui');
  fs.mkdirSync(path.join(mod, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(mod, 'SPEC.md'), '# fast-ui\n\n## Luật\n- U1: nút Lưu bị khoá khi đang gửi\n');
  fs.writeFileSync(path.join(mod, 'tests/format.test.ts'), "test('định dạng ngày', () => {});\n");

  const full = checkSpecs(tmp).errors.join('\n');
  assert.match(full, /fast-ui: rule "U1" in SPEC\.md has no test name containing "U1"/);

  fs.writeFileSync(path.join(tmp, 'project.json'), JSON.stringify({ mode: 'nhanh' }));
  const fast = checkSpecs(tmp).errors.join('\n');
  assert.doesNotMatch(fast, /fast-ui: rule "U1"/);
  assert.match(fast, /rule "R2" in SPEC\.md has no test name containing "R2"/);
});
