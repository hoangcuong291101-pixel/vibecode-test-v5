// Tests for check-tests.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkTests } from './check-tests.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'check-tests.mjs');
const VALID = path.join(DIR, 'fixtures', 'tests-valid');
const INVALID = path.join(DIR, 'fixtures', 'tests-invalid');

test('checkTests passes on valid fixture', () => {
  const res = checkTests(VALID);
  assert.equal(res.ok, true, res.errors.join('\n'));
  assert.equal(res.counts['backend/modules/notes'], 2);

  const cli = spawnSync(process.execPath, [SCRIPT, VALID], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
});

test('checkTests catches .skip, suppressions without reason, decreased baseline, and weak configs', () => {
  const res = checkTests(INVALID);
  assert.equal(res.ok, false);
  const joined = res.errors.join('\n');
  assert.match(joined, /forbidden test modifier "it\.skip"/);
  assert.match(joined, /@ts-ignore is forbidden/);
  assert.match(joined, /@ts-expect-error requires "-- <reason>"/);
  assert.match(joined, /file-wide eslint-disable is forbidden/);
  assert.match(joined, /eslint-disable-next-line\/line requires "-- <reason>"/);
  assert.match(joined, /compilerOptions\.strict must be true/);
  assert.match(joined, /exclude must not omit tests/);
  assert.match(joined, /passWithNoTests: true is forbidden/);
  assert.match(joined, /vitest exclude must not omit module tests/);
  assert.match(joined, /Test count decreased for backend\/modules\/notes: baseline 5, found 1/);
});

test('checkTests --update-baseline writes tests/baseline.json', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-tests-baseline-'));
  fs.mkdirSync(path.join(tmp, 'backend/modules/notes/tests'), { recursive: true });
  fs.writeFileSync(
    path.join(tmp, 'backend/modules/notes/tests/notes.test.ts'),
    "it('R1 works', () => {});\n"
  );
  const cli = spawnSync(process.execPath, [SCRIPT, '--update-baseline', tmp], { encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  const baseline = JSON.parse(fs.readFileSync(path.join(tmp, 'tests/baseline.json'), 'utf8'));
  assert.deepEqual(baseline, { 'backend/modules/notes': 1 });
});
