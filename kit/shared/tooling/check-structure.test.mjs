// Tests for check-structure.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkStructure } from './check-structure.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'check-structure.mjs');
const VALID = path.join(DIR, 'fixtures', 'structure-valid');
const INVALID = path.join(DIR, 'fixtures', 'structure-invalid');

test('checkStructure passes on valid fixture (with design-only warning)', () => {
  const res = checkStructure(VALID);
  assert.equal(res.ok, true, res.errors.join('\n'));
  assert.match(res.warnings.join('\n'), /backend\/modules\/draft: module only has SPEC\.md/);

  const cli = spawnSync(process.execPath, [SCRIPT, VALID], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
});

test('checkStructure catches boundary, contract, deny-deps, naming, migration, SQL, and route violations', () => {
  const res = checkStructure(INVALID);
  assert.equal(res.ok, false);
  const joined = res.errors.join('\n');

  assert.match(joined, /forbidden dependency "prisma"/);
  assert.match(joined, /forbidden dependency "axios"/);
  assert.match(joined, /pure contract graph.*must not import "hono"/);
  assert.match(joined, /pure contract graph must not reach "backend\/modules\/notes\/notes\.route\.ts"/);
  assert.match(joined, /must import "auth" via index\.ts/);
  assert.match(joined, /imports "secret" which is not in needs/);
  assert.match(joined, /avoid LIKE on D1/);
  assert.match(joined, /SQL string concatenation\/interpolation forbidden/);
  assert.match(joined, /route must use validate\(schema\)/);
  assert.match(joined, /badCamelCase\.ts: filename must be kebab-case/);
  assert.match(joined, /submodule name must be "<a>--<b>"/);
  assert.match(joined, /0005_unknown-init\.sql: module prefix does not match/);
  assert.match(joined, /noteCard\.tsx: \.tsx component filename must be PascalCase\.tsx/);
  assert.match(joined, /frontend must import backend via "backend\/contract", not relative path/);

  const cli = spawnSync(process.execPath, [SCRIPT, INVALID], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
});
