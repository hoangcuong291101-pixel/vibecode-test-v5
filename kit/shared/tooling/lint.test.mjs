// Tests for .oxlintrc.json and oxlint-kit-plugin.mjs.
// Run: node --test vibecode/kit/shared/tooling/lint.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLING_DIR = path.dirname(fileURLToPath(import.meta.url));
const SHARED_DIR = path.resolve(TOOLING_DIR, '..');
const OXLINT_RC = path.join(SHARED_DIR, 'root', '.oxlintrc.json');
const FIXTURES_DIR = path.join(TOOLING_DIR, 'fixtures', 'lint');

function findOxlintBin() {
  const candidates = [
    process.env.OXLINT_BIN,
    path.join(TOOLING_DIR, 'node_modules', '.bin', 'oxlint'),
    path.resolve(SHARED_DIR, '..', 'templates', 'team-checklist', 'node_modules', '.bin', 'oxlint'),
    '/tmp/test-lint-gd1/node_modules/.bin/oxlint',
  ].filter(Boolean);
  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return 'oxlint';
}

function runLintOnFixtures() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-lint-test-'));
  try {
    fs.copyFileSync(OXLINT_RC, path.join(tmpDir, '.oxlintrc.json'));
    fs.symlinkSync(TOOLING_DIR, path.join(tmpDir, 'tooling'));
    fs.cpSync(FIXTURES_DIR, tmpDir, { recursive: true });

    const bin = findOxlintBin();
    const res = spawnSync(
      bin,
      ['-c', path.join(tmpDir, '.oxlintrc.json'), '-f', 'json', 'backend', 'web-app-frontend'],
      { cwd: tmpDir, encoding: 'utf8' },
    );

    if (res.error) {
      throw new Error(`Failed to execute oxlint (${bin}): ${res.error.message}`);
    }

    let parsed;
    try {
      parsed = JSON.parse(res.stdout);
    } catch {
      throw new Error(`oxlint did not return valid JSON.\nstatus=${res.status}\nstdout=${res.stdout}\nstderr=${res.stderr}`);
    }

    const byFile = new Map();
    for (const d of parsed.diagnostics || []) {
      const rel = String(d.filename || '').split('\\').join('/');
      if (!byFile.has(rel)) byFile.set(rel, []);
      byFile.get(rel).push(d);
    }
    return { status: res.status, diagnostics: parsed.diagnostics || [], byFile };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

const result = runLintOnFixtures();
const errorsOf = (rel) =>
  (result.byFile.get(rel) || []).filter((d) => d.severity === 'error');
const codesOf = (rel) => new Set(errorsOf(rel).map((d) => d.code));

test('good fixtures pass with zero errors', () => {
  const goodFiles = [
    'backend/modules/demo/core-rules.good.ts',
    'backend/core/format.good.ts',
    'web-app-frontend/core/api/client.good.ts',
    'web-app-frontend/core/styles/fonts.ts',
    'web-app-frontend/core/components/ui/button.tsx',
    'web-app-frontend/modules/demo/ui.good.tsx',
  ];
  for (const rel of goodFiles) {
    assert.deepEqual(
      errorsOf(rel),
      [],
      `Expected 0 errors in ${rel}, got: ${JSON.stringify(errorsOf(rel), null, 2)}`,
    );
  }
});

test('core rules catch explicit any, ban-ts-comment, no-console, denied imports, ascii-identifiers', () => {
  const codes = codesOf('backend/modules/demo/core-rules.bad.ts');
  assert.ok(codes.has('typescript(no-explicit-any)'), `Missing no-explicit-any in ${[...codes]}`);
  assert.ok(codes.has('typescript(ban-ts-comment)'), `Missing ban-ts-comment in ${[...codes]}`);
  assert.ok(codes.has('eslint(no-console)'), `Missing no-console in ${[...codes]}`);
  assert.ok(codes.has('eslint(no-restricted-imports)'), `Missing no-restricted-imports in ${[...codes]}`);
  assert.ok(codes.has('kit(ascii-identifiers)'), `Missing kit/ascii-identifiers in ${[...codes]}`);
});

test('kit/no-locale-format catches toLocale*String and Intl.*Format outside core/', () => {
  const errs = errorsOf('backend/modules/demo/locale.bad.ts');
  assert.equal(errs.filter((e) => e.code === 'kit(no-locale-format)').length, 2);
});

test('react rules catch rules-of-hooks, exhaustive-deps, and no-danger', () => {
  const codes = codesOf('web-app-frontend/modules/demo/react-hooks.bad.tsx');
  assert.ok(codes.has('react-hooks(rules-of-hooks)'), `Missing rules-of-hooks in ${[...codes]}`);
  assert.ok(codes.has('react-hooks(exhaustive-deps)'), `Missing exhaustive-deps in ${[...codes]}`);
  assert.ok(codes.has('react(no-danger)'), `Missing no-danger in ${[...codes]}`);
});

test('a11y rules catch jsx-a11y and kit/icon-button-aria-label', () => {
  const errs = errorsOf('web-app-frontend/modules/demo/a11y.bad.tsx');
  const codes = new Set(errs.map((e) => e.code));
  assert.ok(codes.has('jsx-a11y(alt-text)'), `Missing alt-text in ${[...codes]}`);
  assert.ok(codes.has('jsx-a11y(click-events-have-key-events)'), `Missing click-events-have-key-events in ${[...codes]}`);
  assert.equal(errs.filter((e) => e.code === 'kit(icon-button-aria-label)').length, 2);
});

test('UI style rules catch data-theme, raw colors, inline style, and raw duration', () => {
  const errs = errorsOf('web-app-frontend/modules/demo/ui-styles.bad.tsx');
  const codes = new Set(errs.map((e) => e.code));
  assert.ok(codes.has('kit(no-data-theme)'), `Missing no-data-theme in ${[...codes]}`);
  assert.ok(codes.has('kit(no-raw-color)'), `Missing no-raw-color in ${[...codes]}`);
  assert.ok(codes.has('kit(no-inline-style)'), `Missing no-inline-style in ${[...codes]}`);
  assert.ok(codes.has('kit(no-raw-duration)'), `Missing no-raw-duration in ${[...codes]}`);
});

test('kit/require-data-test catches all interactive elements without data-test', () => {
  const errs = errorsOf('web-app-frontend/modules/demo/data-test.bad.tsx');
  const count = errs.filter((e) => e.code === 'kit(require-data-test)').length;
  assert.equal(count, 8, `Expected 8 require-data-test errors, got ${count}`);
});

test('import and fetch rules catch relative backend import, restricted UI imports, and direct fetch', () => {
  const errs = errorsOf('web-app-frontend/modules/demo/imports-fetch.bad.tsx');
  const codes = new Set(errs.map((e) => e.code));
  assert.ok(codes.has('kit(no-relative-backend-import)'), `Missing no-relative-backend-import in ${[...codes]}`);
  assert.ok(codes.has('kit(no-direct-fetch)'), `Missing no-direct-fetch in ${[...codes]}`);
  assert.equal(errs.filter((e) => e.code === 'kit(restricted-ui-imports)').length, 3);
});
