#!/usr/bin/env node
// check-shared.mjs: Verify shared.lock.json SHA-256 hashes against files on disk.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCliArgs } from './_utils.mjs';

export function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function checkShared(rootDir) {
  const errors = [];
  const warnings = [];
  const lockPath = path.join(rootDir, 'shared.lock.json');

  if (!fs.existsSync(lockPath)) {
    errors.push('shared.lock.json not found');
    return { ok: false, errors, warnings, checked: 0 };
  }

  let lock;
  try {
    lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  } catch (err) {
    errors.push(`shared.lock.json is invalid JSON: ${err.message}`);
    return { ok: false, errors, warnings, checked: 0 };
  }

  if (!lock || typeof lock !== 'object' || !lock.files || typeof lock.files !== 'object' || Array.isArray(lock.files)) {
    errors.push('shared.lock.json must contain a "files" object mapping relative paths to SHA-256 hashes');
    return { ok: false, errors, warnings, checked: 0 };
  }

  let checked = 0;
  for (const [relPath, entry] of Object.entries(lock.files)) {
    const expectedRaw = typeof entry === 'string' ? entry : entry?.sha256;
    if (!expectedRaw || typeof expectedRaw !== 'string') {
      errors.push(`Invalid hash entry for ${relPath} in shared.lock.json`);
      continue;
    }
    const expected = expectedRaw.replace(/^sha256:/, '').toLowerCase();
    const fullPath = path.join(rootDir, relPath);
    if (!fs.existsSync(fullPath)) {
      errors.push(`Missing locked shared file: ${relPath}`);
      continue;
    }
    const actual = sha256File(fullPath).toLowerCase();
    checked++;
    if (actual !== expected) {
      errors.push(`Shared file modified: ${relPath} (expected ${expected.slice(0, 12)}..., got ${actual.slice(0, 12)}...)`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, checked };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const { root } = parseCliArgs(process.argv.slice(2));
  const res = checkShared(root);
  for (const w of res.warnings) console.warn(`WARN: ${w}`);
  for (const e of res.errors) console.error(`ERROR: ${e}`);
  if (res.ok) {
    console.log(`check-shared: OK (${res.checked} locked files verified)`);
    process.exit(0);
  } else {
    console.error(`check-shared: ${res.errors.length} error(s)`);
    process.exit(1);
  }
}
