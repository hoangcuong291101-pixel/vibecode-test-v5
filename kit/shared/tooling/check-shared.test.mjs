// Tests for check-shared.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { checkShared, sha256File } from './check-shared.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(DIR, 'check-shared.mjs');
const FIXTURE_VALID = path.join(DIR, 'fixtures', 'shared-valid');

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

test('checkShared passes when all locked files match SHA-256', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-shared-ok-'));
  copyDir(FIXTURE_VALID, tmp);
  const hash = sha256File(path.join(tmp, 'backend/core/hello.ts'));
  fs.writeFileSync(
    path.join(tmp, 'shared.lock.json'),
    JSON.stringify({ version: 1, files: { 'backend/core/hello.ts': hash } }, null, 2)
  );
  const res = checkShared(tmp);
  assert.equal(res.ok, true, res.errors.join('\n'));
  assert.equal(res.checked, 1);

  const cli = spawnSync(process.execPath, [SCRIPT, tmp], { encoding: 'utf8' });
  assert.equal(cli.status, 0);
});

test('checkShared fails when a locked file is modified or missing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-shared-bad-'));
  copyDir(FIXTURE_VALID, tmp);
  const hash = sha256File(path.join(tmp, 'backend/core/hello.ts'));
  fs.writeFileSync(
    path.join(tmp, 'shared.lock.json'),
    JSON.stringify(
      {
        version: 1,
        files: {
          'backend/core/hello.ts': hash,
          'backend/core/missing.ts': hash,
        },
      },
      null,
      2
    )
  );
  fs.appendFileSync(path.join(tmp, 'backend/core/hello.ts'), '\n// modified\n');

  const res = checkShared(tmp);
  assert.equal(res.ok, false);
  assert.match(res.errors.join('\n'), /Shared file modified: backend\/core\/hello\.ts/);
  assert.match(res.errors.join('\n'), /Missing locked shared file: backend\/core\/missing\.ts/);

  const cli = spawnSync(process.execPath, [SCRIPT, tmp], { encoding: 'utf8' });
  assert.equal(cli.status, 1);
});

test('checkShared fails when shared.lock.json is missing', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-shared-nolock-'));
  const res = checkShared(tmp);
  assert.equal(res.ok, false);
  assert.match(res.errors.join('\n'), /shared\.lock\.json not found/);
});
