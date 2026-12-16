import { applyD1Migrations } from 'cloudflare:test';
import type { D1Migration } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

// Helpers for migration tests (testing skill, "Migration tests").
// Flow: resetDatabase() -> applyMigrationsUpTo(N - 1) -> insertRows(...) -> applyMigrationsUpTo(N) -> assert.
// `setup.ts` applies every migration before each test file, so a migration test starts by dropping everything.

const migrations = (): D1Migration[] => (env as unknown as { MIGRATIONS: D1Migration[] }).MIGRATIONS;

// Drops every table so the migrations can be replayed step by step.
export async function resetDatabase(): Promise<void> {
  const { results } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'",
  ).all<{ name: string }>();
  await env.DB.exec('PRAGMA defer_foreign_keys = on');
  for (const { name } of results) await env.DB.exec(`DROP TABLE IF EXISTS "${name}"`);
}

// Applies the migrations whose number is at most `n` (0 = none). Already applied ones are skipped.
export async function applyMigrationsUpTo(n: number): Promise<void> {
  const wanted = migrations().filter((m) => Number(m.name.slice(0, 4)) <= n);
  await applyD1Migrations(env.DB, wanted);
}

// Inserts rows with plain parametrised SQL: insertRows('todos', [{ title: 'A', ... }]).
export async function insertRows(table: string, rows: Record<string, string | number | null>[]): Promise<void> {
  for (const row of rows) {
    const cols = Object.keys(row);
    const marks = cols.map(() => '?').join(', ');
    await env.DB.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${marks})`).bind(...cols.map((c) => row[c])).run();
  }
}

export async function countRows(table: string): Promise<number> {
  const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{ n: number }>();
  return row?.n ?? 0;
}

// `PRAGMA foreign_key_check` returns no rows when every foreign key is satisfied.
export async function foreignKeyViolations(): Promise<number> {
  const { results } = await env.DB.prepare('PRAGMA foreign_key_check').all();
  return results.length;
}
