#!/usr/bin/env node
// Backs up the LOCAL D1 database to .kit/backups/<time>-<label>.sql (wrangler d1 export, schema and data).
// Usage (inside the project folder): node scripts/db-backup.mjs [label]     label: kebab-case, default "manual"
// Keeps the newest 10 backups. Prints the path of the new file. Exit 1 when the export fails or is empty.
// Restore (the Leader only, after the customer agreed): delete backend/.wrangler/state/v3/d1, npm run db:migrate,
// then npx wrangler d1 execute DB --local --config backend/wrangler.jsonc --persist-to backend/.wrangler/state --file <backup>.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const KEEP = 10;
const label = (process.argv[2] ?? 'manual').toLowerCase();
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(label)) {
  console.error('label must be kebab-case, for example before-0004');
  process.exit(1);
}

const dir = path.join('.kit', 'backups');
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const out = path.join(dir, `${stamp}-${label}.sql`);

const r = spawnSync('npx', ['wrangler', 'd1', 'export', 'DB', '--local', '--config', 'backend/wrangler.jsonc', '--persist-to', 'backend/.wrangler/state', '--output', out], { stdio: 'inherit', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
if (r.status !== 0 || !fs.existsSync(out) || fs.statSync(out).size === 0) {
  console.error('Backup failed: the export is missing or empty.');
  process.exit(1);
}

const old = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().slice(0, -KEEP);
for (const f of old) fs.rmSync(path.join(dir, f));
console.log(`Backup written: ${out}`);
