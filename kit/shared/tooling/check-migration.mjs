#!/usr/bin/env node
// Static check of the D1 migrations of a project. No database needed.
// Usage (run from vibecode/):
//   node kit/shared/tooling/check-migration.mjs --project projects/<name> [--class A|B|C|D] [--all] [--record] [files...]
//   --project  project folder (default: current folder)
//   --class    class declared in specs/PLAN.md (`Data change`); exit 1 when the detected class is higher
//   --all      analyse every migration (default: only those not yet recorded as applied)
//   --record   after a successful LOCAL apply: store the SHA-256 of every migration in .kit/applied-migrations.json
//   files      migration files to analyse (default: all, or the unrecorded ones)
// Checks: file name NNNN_kebab-case.sql, numbers 0001, 0002 ... without gaps; an applied (recorded) migration is
// unchanged (hash); destructive statements; rebuilds; db/seed.sql has no UPDATE/DELETE/DROP/REPLACE.
// Classes (kit/skills/build/SKILL.md): A add only, B keeps data but changes its shape, C loses data,
// D bulk-edits or bulk-deletes data. Output ends with `class=<A|B|C|D>`. Exit 0 ok, 1 problem.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ORDER = ['A', 'B', 'C', 'D'];
const NAME = /^(\d{4})_[a-z0-9]+(-[a-z0-9]+)*\.sql$/;
export const APPLIED_FILE = path.join('.kit', 'applied-migrations.json');

// ---------- SQL text helpers ----------
// Lower-case, without comments; string literals become '' and quoted identifiers lose their quotes.
export function clean(sql) {
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    const two = sql.slice(i, i + 2);
    if (two === '--') {
      while (i < sql.length && sql[i] !== '\n') i++;
      out += '\n';
    } else if (two === '/*') {
      const j = sql.indexOf('*/', i + 2);
      i = j < 0 ? sql.length : j + 1;
      out += ' ';
    } else if (c === "'") {
      i++;
      while (i < sql.length && !(sql[i] === "'" && sql[i + 1] !== "'")) i += sql[i] === "'" ? 2 : 1;
      out += "''";
    } else if (c === '"' || c === '`' || c === '[') {
      const close = c === '[' ? ']' : c;
      const j = sql.indexOf(close, i + 1);
      out += sql.slice(i + 1, j < 0 ? sql.length : j);
      i = j < 0 ? sql.length : j;
    } else out += c;
  }
  return out.toLowerCase();
}

// Splits cleaned SQL into statements; a CREATE TRIGGER body keeps its inner semicolons.
export function statements(sql) {
  const out = [];
  let cur = '';
  for (const ch of clean(sql)) {
    cur += ch;
    if (ch !== ';') continue;
    const s = cur.trim();
    if (/^create\s+(temp\w*\s+)?trigger\b/.test(s) && !/\bend\s*;$/.test(s)) continue;
    out.push(s.replace(/;$/, '').replace(/\s+/g, ' ').trim());
    cur = '';
  }
  if (cur.trim()) out.push(cur.replace(/\s+/g, ' ').trim());
  return out.filter(Boolean);
}

function splitTop(s) {
  const parts = [];
  let depth = 0;
  let cur = '';
  for (const c of s) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) {
      parts.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function bodyOf(stmt) {
  const a = stmt.indexOf('(');
  const b = stmt.lastIndexOf(')');
  return a < 0 || b < a ? '' : stmt.slice(a + 1, b);
}

const TABLE_ITEM = /^(primary|foreign|unique|check|constraint)\b/;
// Reads `create table [if not exists] name (...)`: { name, cols: [{name, type}], cascadeParents: [table] }
function parseCreateTable(stmt) {
  const m = /^create\s+(?:temp\w*\s+)?table\s+(?:if\s+not\s+exists\s+)?([\w.]+)/.exec(stmt);
  if (!m) return null;
  const cols = [];
  const cascadeParents = [];
  for (const item of splitTop(bodyOf(stmt))) {
    const ref = /\breferences\s+(\w+)[^,]*?on\s+delete\s+cascade/.exec(item);
    if (ref) cascadeParents.push(ref[1]);
    if (TABLE_ITEM.test(item)) continue;
    const [name, type = ''] = item.split(/\s+/);
    cols.push({ name, type: type.replace(/\(.*$/, '') });
  }
  return { name: m[1], cols, cascadeParents };
}

// Replays earlier migrations statically: table -> { cols, cascadeParents }.
export function buildSchema(sqlList) {
  const schema = new Map();
  for (const sql of sqlList) {
    for (const s of statements(sql)) {
      const t = parseCreateTable(s);
      if (t) schema.set(t.name, t);
      let m;
      if ((m = /^alter\s+table\s+(\w+)\s+add\s+(?:column\s+)?(\w+)\s*(\w*)/.exec(s)) && schema.has(m[1])) {
        schema.get(m[1]).cols.push({ name: m[2], type: m[3] });
      } else if ((m = /^alter\s+table\s+(\w+)\s+rename\s+to\s+(\w+)/.exec(s)) && schema.has(m[1])) {
        const t0 = schema.get(m[1]);
        schema.delete(m[1]);
        schema.set(m[2], { ...t0, name: m[2] });
      } else if ((m = /^alter\s+table\s+(\w+)\s+rename\s+column\s+(\w+)\s+to\s+(\w+)/.exec(s)) && schema.has(m[1])) {
        for (const c of schema.get(m[1]).cols) if (c.name === m[2]) c.name = m[3];
      } else if ((m = /^alter\s+table\s+(\w+)\s+drop\s+(?:column\s+)?(\w+)/.exec(s)) && schema.has(m[1])) {
        const t0 = schema.get(m[1]);
        t0.cols = t0.cols.filter((c) => c.name !== m[2]);
      } else if ((m = /^drop\s+table\s+(?:if\s+exists\s+)?(\w+)/.exec(s))) schema.delete(m[1]);
    }
  }
  return schema;
}

const NARROW = /^(integer|int|real|numeric|boolean)$/;
const maxClass = (a, b) => (ORDER.indexOf(b) > ORDER.indexOf(a) ? b : a);

// ---------- analysis of one migration ----------
// before: array of the SQL texts of the earlier migrations. Returns { cls, findings: [{cls?, level, msg}] }.
export function analyze(sql, before = []) {
  const stmts = statements(sql);
  const schema = buildSchema(before);
  const findings = [];
  let cls = 'A';
  const add = (c, msg) => {
    cls = maxClass(cls, c);
    findings.push({ level: 'class', cls: c, msg });
  };
  const error = (msg) => findings.push({ level: 'error', msg });

  if (/\bpragma\s+foreign_keys\b/.test(clean(sql))) error('PRAGMA foreign_keys is ignored by D1; use PRAGMA defer_foreign_keys = on');

  const hasDefer = /\bpragma\s+defer_foreign_keys\s*=\s*(on|true|1)\b/.test(clean(sql));
  const origin = new Map(); // table name in this file -> pre-existing table it descends from (or null)
  for (const name of schema.keys()) origin.set(name, name);
  const defs = new Map(); // tables created in this file -> definition
  const copies = []; // { into, from, cols: [names] | null, count: number | '*' }
  let rebuilt = false;

  for (const s of stmts) {
    let m;
    const created = parseCreateTable(s);
    if (created) {
      defs.set(created.name, created);
      origin.set(created.name, null);
      add('A', `create table ${created.name}`);
    } else if ((m = /^create\s+(unique\s+)?index\b/.exec(s))) {
      if (m[1] && /\bon\s+(\w+)/.exec(s) && origin.get(/\bon\s+(\w+)/.exec(s)[1])) add('B', 'unique index on an existing table can fail on old data');
      else add('A', 'create index');
    } else if ((m = /^alter\s+table\s+(\w+)\s+add\s+(?:column\s+)?(\w+)(.*)$/.exec(s))) {
      const rest = m[3];
      if (/\bnot\s+null\b/.test(rest) && !/\bdefault\b/.test(rest)) error(`ADD COLUMN ${m[2]} is NOT NULL without DEFAULT (SQLite rejects it on a table with rows)`);
      if (/\bcheck\b/.test(rest)) add('B', `add column ${m[2]} with CHECK: old rows may violate it`);
      else add('A', `add column ${m[2]}`);
    } else if ((m = /^alter\s+table\s+(\w+)\s+rename\s+to\s+(\w+)/.exec(s))) {
      origin.set(m[2], origin.get(m[1]) ?? null);
      origin.delete(m[1]);
      if (defs.has(m[1])) defs.set(m[2], { ...defs.get(m[1]), name: m[2] });
      add('B', `rename table ${m[1]} to ${m[2]}`);
    } else if ((m = /^alter\s+table\s+(\w+)\s+rename\s+column\s+(\w+)\s+to\s+(\w+)/.exec(s))) {
      add('B', `rename column ${m[1]}.${m[2]} to ${m[3]}`);
    } else if ((m = /^alter\s+table\s+(\w+)\s+drop\s+(?:column\s+)?(\w+)/.exec(s))) {
      add('C', `DROP COLUMN ${m[1]}.${m[2]} deletes that column's data`);
    } else if ((m = /^drop\s+table\s+(?:if\s+exists\s+)?(\w+)/.exec(s))) {
      const table = m[1];
      const base = origin.get(table);
      origin.delete(table);
      if (!base) continue; // a table created in this same file (temporary copy)
      const copy = copies.find((c) => c.from === table);
      if (!copy) {
        add('C', `DROP TABLE ${table} deletes the table and all its rows`);
        continue;
      }
      rebuilt = true;
      const old = schema.get(base);
      const target = defs.get(copy.into);
      const children = [...schema.values()].filter((t) => t.name !== base && t.cascadeParents.includes(base)).map((t) => t.name);
      if (children.length) add('C', `rebuild of ${base}: DROP TABLE ${table} cascades to rows of ${children.join(', ')} (ON DELETE CASCADE)`);
      if (!old || !target) {
        add('B', `rebuild of ${base} (no earlier schema to compare columns)`);
        continue;
      }
      const copied = copy.cols ?? (copy.count === '*' ? old.cols.map((c) => c.name) : target.cols.slice(0, copy.count).map((c) => c.name));
      const missing = old.cols.filter((c) => !copied.includes(c.name) || !target.cols.some((t) => t.name === c.name));
      if (missing.length) add('C', `rebuild of ${base} loses column(s): ${missing.map((c) => c.name).join(', ')}`);
      const narrowed = old.cols.filter((c) => {
        const t = target.cols.find((x) => x.name === c.name);
        return t && t.type !== c.type && NARROW.test(t.type) && !NARROW.test(c.type);
      });
      if (narrowed.length) add('C', `rebuild of ${base} narrows type of: ${narrowed.map((c) => c.name).join(', ')}`);
      add('B', `rebuild of ${base} (copies the data)`);
    } else if ((m = /^drop\s+(index|trigger|view)\b/.exec(s))) {
      add('B', `drop ${m[1]}`);
    } else if ((m = /^insert\s+(?:or\s+(\w+)\s+)?into\s+(\w+)\s*(\([^)]*\))?\s*select\s+(.*?)\s+from\s+(\w+)/.exec(s))) {
      if (m[1] === 'replace') add('D', `INSERT OR REPLACE INTO ${m[2]} overwrites rows`);
      const selectList = splitTop(m[4]);
      copies.push({
        into: m[2],
        from: m[5],
        cols: m[3] ? m[3].slice(1, -1).split(',').map((x) => x.trim()) : null,
        count: selectList.length === 1 && selectList[0] === '*' ? '*' : selectList.length,
      });
      add('B', `INSERT INTO ${m[2]} ... SELECT copies data`);
    } else if (/^(insert\s+or\s+replace|replace)\b/.test(s)) {
      add('D', 'INSERT OR REPLACE / REPLACE INTO overwrites rows');
    } else if (/\bor\s+replace\b/.test(s) && !/^create\b/.test(s)) {
      add('D', 'OR REPLACE overwrites rows');
    } else if ((m = /^insert\b/.exec(s))) {
      add('B', 'INSERT of data inside a migration (sample data belongs in db/seed.sql)');
    } else if ((m = /^delete\s+from\s+(\w+)/.exec(s))) {
      add('D', `DELETE FROM ${m[1]}${/\bwhere\b/.test(s) ? ' (with WHERE)' : ' without WHERE'} removes rows`);
    } else if ((m = /^update\s+(\w+)/.exec(s))) {
      if (/\bwhere\b/.test(s)) add('B', `UPDATE ${m[1]} with WHERE (backfill)`);
      else add('D', `UPDATE ${m[1]} without WHERE changes every row`);
    }
  }
  if (rebuilt && !hasDefer) error('table rebuild needs PRAGMA defer_foreign_keys = on at the top of the file (D1 keeps foreign keys always on)');
  return { cls, findings };
}

// Seed rule: db/seed.sql runs on every start.sh, so it may only add.
export function checkSeed(sql) {
  const bad = [];
  for (const s of statements(sql)) {
    if (/^(update|delete|drop)\b/.test(s)) bad.push(`db/seed.sql must not contain ${s.split(' ')[0].toUpperCase()}`);
    else if (/^(insert\s+or\s+replace|replace)\b/.test(s)) bad.push('db/seed.sql must not contain OR REPLACE');
  }
  return bad;
}

// ---------- project level ----------
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

function readRecord(project) {
  try {
    return JSON.parse(fs.readFileSync(path.join(project, APPLIED_FILE), 'utf8'));
  } catch {
    return {};
  }
}

export function listMigrations(project) {
  const dir = path.join(project, 'migrations');
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort() : [];
}

// Returns { ok, lines, cls, errors } for a project; `files` limits what is analysed.
export function checkProject(project, { declared, all = false, files = [] } = {}) {
  const errors = [];
  const lines = [];
  const names = listMigrations(project);
  const record = readRecord(project);
  names.forEach((n, i) => {
    if (!NAME.test(n)) errors.push(`${n}: name must look like 0003_english-description.sql`);
    else if (Number(n.slice(0, 4)) !== i + 1) errors.push(`${n}: expected number ${String(i + 1).padStart(4, '0')} (numbers must be consecutive, no gaps)`);
  });
  for (const [n, hash] of Object.entries(record)) {
    const fp = path.join(project, 'migrations', n);
    if (!fs.existsSync(fp)) errors.push(`${n}: an applied migration was deleted or renamed`);
    else if (sha(fs.readFileSync(fp)) !== hash) errors.push(`${n}: an applied migration was edited; add a new migration instead (RULES.md section 11)`);
  }
  const wanted = files.length ? files.map((f) => path.basename(f)) : names.filter((n) => all || !(n in record));
  let cls = 'A';
  for (const n of wanted) {
    const fp = path.join(project, 'migrations', n);
    if (!fs.existsSync(fp)) {
      errors.push(`${n}: file not found`);
      continue;
    }
    const before = names.filter((x) => x < n).map((x) => fs.readFileSync(path.join(project, 'migrations', x), 'utf8'));
    const r = analyze(fs.readFileSync(fp, 'utf8'), before);
    cls = maxClass(cls, r.cls);
    lines.push(`${n}: class ${r.cls}`);
    for (const f of r.findings) {
      if (f.level === 'error') errors.push(`${n}: ${f.msg}`);
      else if (f.cls !== 'A') lines.push(`  ${f.cls}: ${f.msg}`);
    }
  }
  if (!wanted.length) lines.push('no new migrations to check');
  const seedPath = path.join(project, 'db', 'seed.sql');
  if (fs.existsSync(seedPath)) for (const e of checkSeed(fs.readFileSync(seedPath, 'utf8'))) errors.push(e);
  if (declared && ORDER.indexOf(cls) > ORDER.indexOf(declared)) {
    errors.push(`declared class ${declared} but found class ${cls}: stop, go back to the Leader (the data-change step in the lam workflow)`);
  }
  return { ok: errors.length === 0, lines, errors, cls };
}

export function recordApplied(project) {
  const record = readRecord(project);
  for (const n of listMigrations(project)) {
    const h = sha(fs.readFileSync(path.join(project, 'migrations', n)));
    if (record[n] && record[n] !== h) throw new Error(`${n}: already recorded with different content`);
    record[n] = h;
  }
  fs.mkdirSync(path.join(project, '.kit'), { recursive: true });
  fs.writeFileSync(path.join(project, APPLIED_FILE), JSON.stringify(record, null, 2) + '\n');
  return Object.keys(record).length;
}

function main(argv) {
  const opts = { project: '.', declared: undefined, all: false, record: false, files: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--project') opts.project = argv[++i];
    else if (a === '--class') opts.declared = String(argv[++i]).toUpperCase();
    else if (a === '--all') opts.all = true;
    else if (a === '--record') opts.record = true;
    else opts.files.push(a);
  }
  if (opts.declared && !ORDER.includes(opts.declared)) {
    console.error('--class must be A, B, C or D');
    return 1;
  }
  const project = path.resolve(opts.project);
  const r = checkProject(project, opts);
  for (const l of r.lines) console.log(l);
  for (const e of r.errors) console.error(`ERROR ${e}`);
  if (!r.ok) return 1;
  if (opts.record) {
    try {
      console.log(`recorded ${recordApplied(project)} applied migration(s) in ${APPLIED_FILE}`);
    } catch (e) {
      console.error(`ERROR ${e.message}`);
      return 1;
    }
  }
  console.log(`class=${r.cls}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
