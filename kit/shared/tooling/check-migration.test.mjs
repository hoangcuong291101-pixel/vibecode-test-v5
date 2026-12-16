// Tests for check-migration.mjs. Run: node --test vibecode/kit/shared/tooling/check-migration.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { analyze, checkSeed } from './check-migration.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-migration.mjs');
const KIT = path.resolve(path.dirname(SCRIPT), '../..');

const USERS = `CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age TEXT, created_at TEXT NOT NULL);`;
const SESSIONS = `CREATE TABLE sessions (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE);`;
const TODOS = `CREATE TABLE todos (id INTEGER PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');`;
const errors = (r) => r.findings.filter((f) => f.level === 'error').map((f) => f.msg);

function project(files, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-migration-test-'));
  fs.mkdirSync(path.join(dir, 'migrations'));
  for (const [n, sql] of Object.entries(files)) fs.writeFileSync(path.join(dir, 'migrations', n), sql);
  for (const [rel, text] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  return dir;
}
function run(args) {
  const r = spawnSync('node', [SCRIPT, ...args], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

// ---------- class A ----------
test('class A: create table, create index, add column with default or NULL', () => {
  for (const sql of [
    'CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT NOT NULL);',
    'CREATE INDEX idx_a ON users (name);',
    "ALTER TABLE users ADD COLUMN nick TEXT NOT NULL DEFAULT '';",
    'ALTER TABLE users ADD COLUMN due TEXT NULL;',
    '-- DROP TABLE users;\nCREATE TABLE x (id INTEGER); /* DELETE FROM users; */',
  ]) {
    const r = analyze(sql, [USERS]);
    assert.equal(r.cls, 'A', sql);
    assert.deepEqual(errors(r), [], sql);
  }
});

test('ADD COLUMN NOT NULL without DEFAULT is an error', () => {
  const r = analyze('ALTER TABLE users ADD COLUMN nick TEXT NOT NULL;', [USERS]);
  assert.equal(errors(r).length, 1);
});

// ---------- class B ----------
test('class B: rename, backfill with WHERE, unique index on existing table, rebuild that keeps every column', () => {
  assert.equal(analyze('ALTER TABLE users RENAME COLUMN name TO full_name;', [USERS]).cls, 'B');
  assert.equal(analyze('ALTER TABLE users RENAME TO people;', [USERS]).cls, 'B');
  assert.equal(analyze("UPDATE users SET age = '0' WHERE age IS NULL;", [USERS]).cls, 'B');
  assert.equal(analyze('CREATE UNIQUE INDEX uq_name ON users (name);', [USERS]).cls, 'B');
  const rebuild = `PRAGMA defer_foreign_keys = on;
CREATE TABLE new_todos (id INTEGER PRIMARY KEY, title TEXT NOT NULL CHECK (length(title) > 0), note TEXT NOT NULL DEFAULT '');
INSERT INTO new_todos (id, title, note) SELECT id, title, note FROM todos;
DROP TABLE todos;
ALTER TABLE new_todos RENAME TO todos;`;
  const r = analyze(rebuild, [TODOS]);
  assert.equal(r.cls, 'B');
  assert.deepEqual(errors(r), []);
});

// ---------- class C ----------
test('class C: DROP TABLE and DROP COLUMN', () => {
  assert.equal(analyze('DROP TABLE users;', [USERS]).cls, 'C');
  assert.equal(analyze('ALTER TABLE users DROP COLUMN age;', [USERS]).cls, 'C');
});

test('class C: rebuild that leaves a column out', () => {
  const sql = `PRAGMA defer_foreign_keys = on;
CREATE TABLE new_todos (id INTEGER PRIMARY KEY, title TEXT NOT NULL);
INSERT INTO new_todos (id, title) SELECT id, title FROM todos;
DROP TABLE todos;
ALTER TABLE new_todos RENAME TO todos;`;
  const r = analyze(sql, [TODOS]);
  assert.equal(r.cls, 'C');
  assert.match(r.findings.map((f) => f.msg).join('\n'), /loses column\(s\): note/);
});

test('class C: rebuild without any copy, and rebuild that narrows a type', () => {
  assert.equal(analyze('PRAGMA defer_foreign_keys = on;\nCREATE TABLE new_todos (id INTEGER PRIMARY KEY);\nDROP TABLE todos;\nALTER TABLE new_todos RENAME TO todos;', [TODOS]).cls, 'C');
  const narrow = `PRAGMA defer_foreign_keys = on;
CREATE TABLE new_users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age INTEGER, created_at TEXT NOT NULL);
INSERT INTO new_users SELECT * FROM users;
DROP TABLE users;
ALTER TABLE new_users RENAME TO users;`;
  const r = analyze(narrow, [USERS]);
  assert.equal(r.cls, 'C');
  assert.match(r.findings.map((f) => f.msg).join('\n'), /narrows type of: age/);
});

test('class C: rebuilding a parent table whose child has ON DELETE CASCADE', () => {
  const sql = `PRAGMA defer_foreign_keys = on;
CREATE TABLE new_users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, age TEXT, created_at TEXT NOT NULL);
INSERT INTO new_users SELECT * FROM users;
DROP TABLE users;
ALTER TABLE new_users RENAME TO users;`;
  const r = analyze(sql, [USERS, SESSIONS]);
  assert.equal(r.cls, 'C');
  assert.match(r.findings.map((f) => f.msg).join('\n'), /cascades to rows of sessions/);
});

test('rebuild by renaming the old table first is also understood', () => {
  const sql = `PRAGMA defer_foreign_keys = on;
ALTER TABLE todos RENAME TO old_todos;
CREATE TABLE todos (id INTEGER PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
INSERT INTO todos SELECT * FROM old_todos;
DROP TABLE old_todos;`;
  assert.equal(analyze(sql, [TODOS]).cls, 'B');
});

// ---------- class D ----------
test('class D: UPDATE or DELETE without WHERE, OR REPLACE, DELETE with WHERE', () => {
  assert.equal(analyze('UPDATE users SET age = NULL;', [USERS]).cls, 'D');
  assert.equal(analyze('DELETE FROM users;', [USERS]).cls, 'D');
  assert.equal(analyze("DELETE FROM users WHERE name = 'x';", [USERS]).cls, 'D');
  assert.equal(analyze("INSERT OR REPLACE INTO users (id, name, created_at) VALUES (1, 'a', 'b');", [USERS]).cls, 'D');
  assert.equal(analyze('REPLACE INTO users (id) VALUES (1);', [USERS]).cls, 'D');
});

test('class is the highest found', () => {
  assert.equal(analyze('CREATE TABLE x (id INTEGER);\nDROP TABLE users;\nUPDATE users SET age = NULL;', [USERS]).cls, 'D');
});

// ---------- rebuild rules ----------
test('rebuild without PRAGMA defer_foreign_keys is an error; PRAGMA foreign_keys is an error', () => {
  const sql = `CREATE TABLE new_todos (id INTEGER PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
INSERT INTO new_todos SELECT * FROM todos;
DROP TABLE todos;
ALTER TABLE new_todos RENAME TO todos;`;
  assert.match(errors(analyze(sql, [TODOS])).join(), /defer_foreign_keys/);
  assert.match(errors(analyze('PRAGMA foreign_keys = off;\nCREATE TABLE x (id INTEGER);', [])).join(), /foreign_keys is ignored/);
});

// ---------- seed rule ----------
test('seed: INSERT OR IGNORE and WITH ... INSERT are fine; UPDATE, DELETE, DROP, OR REPLACE are not', () => {
  assert.deepEqual(checkSeed("INSERT OR IGNORE INTO users (name) VALUES ('a'); WITH s (x) AS (VALUES (1)) INSERT INTO t SELECT x FROM s;"), []);
  assert.equal(checkSeed("UPDATE users SET name = 'a' WHERE id = 1;").length, 1);
  assert.equal(checkSeed('DELETE FROM users;').length, 1);
  assert.equal(checkSeed('DROP TABLE users;').length, 1);
  assert.equal(checkSeed("INSERT OR REPLACE INTO users (id) VALUES (1);").length, 1);
});

// ---------- project level (CLI) ----------
test('CLI: a clean project is class A and exits 0', () => {
  const dir = project({ '0001_users.sql': USERS, '0002_notes.sql': 'CREATE TABLE notes (id INTEGER PRIMARY KEY);' });
  const r = run(['--project', dir]);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /class=A/);
});

test('CLI: bad file name and a gap in the numbers fail', () => {
  const dir = project({ '0001_users.sql': USERS, '0003_notes.sql': 'CREATE TABLE notes (id INTEGER);', 'Add_Stuff.sql': 'SELECT 1;' });
  const r = run(['--project', dir]);
  assert.equal(r.code, 1);
  assert.match(r.err, /Add_Stuff\.sql: name must look like/);
  assert.match(r.err, /0003_notes\.sql: expected number/);
});

test('CLI: --class lower than the detected class fails; equal or higher passes', () => {
  const dir = project({ '0001_users.sql': USERS, '0002_drop.sql': 'DROP TABLE users;' });
  const bad = run(['--project', dir, '--class', 'B']);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /declared class B but found class C/);
  assert.equal(run(['--project', dir, '--class', 'C']).code, 0);
});

test('CLI: --record stores hashes; editing an applied migration then fails; new migrations are checked alone', () => {
  const dir = project({ '0001_users.sql': USERS });
  assert.equal(run(['--project', dir, '--record']).code, 0);
  assert.ok(fs.existsSync(path.join(dir, '.kit', 'applied-migrations.json')));
  fs.writeFileSync(path.join(dir, 'migrations', '0002_drop.sql'), 'DROP TABLE users;');
  const next = run(['--project', dir]);
  assert.match(next.out, /0002_drop\.sql: class C/);
  assert.doesNotMatch(next.out, /0001_users/);
  fs.appendFileSync(path.join(dir, 'migrations', '0001_users.sql'), '\n-- edited');
  const bad = run(['--project', dir]);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /0001_users\.sql: an applied migration was edited/);
});

test('CLI: db/seed.sql with DELETE fails', () => {
  const dir = project({ '0001_users.sql': USERS }, { 'db/seed.sql': 'DELETE FROM users;' });
  const r = run(['--project', dir]);
  assert.equal(r.code, 1);
  assert.match(r.err, /db\/seed\.sql must not contain DELETE/);
});

test('the migrations of the starter template and the auth module are class A', () => {
  for (const rel of ['templates/starter', 'shared']) {
    const r = run(['--project', path.join(KIT, rel), '--all', '--class', 'A']);
    assert.equal(r.code, 0, `${rel}: ${r.err}`);
    assert.match(r.out, /class=A/, rel);
  }
});
