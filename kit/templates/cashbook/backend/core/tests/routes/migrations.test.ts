import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('database migrations & CHECK constraints', () => {
  it('enforces transaction and recurring_rules CHECK constraints', async () => {
    const u = await env.DB.prepare(
      "INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES ('miguser', 'Mig', 'h', 's', 100000, '2026-01-01T00:00:00Z')",
    ).run();
    const uid = u.meta.last_row_id;

    const w1 = (await env.DB.prepare(
      "INSERT INTO wallets (user_id, name, name_key, kind, color, opening_balance, created_at, updated_at) VALUES (?, 'Vi 1', 'vi 1', 'cash', 'w1', 0, '2026-01-01', '2026-01-01')",
    ).bind(uid).run()).meta.last_row_id;

    const c1 = (await env.DB.prepare(
      "INSERT INTO categories (user_id, kind, name, name_key, color, icon, created_at, updated_at) VALUES (?, 'expense', 'An uong', 'an uong', 'c1', 'utensils', '2026-01-01', '2026-01-01')",
    ).bind(uid).run()).meta.last_row_id;

    // amount <= 0 rejected
    await expect(
      env.DB.prepare(
        "INSERT INTO transactions (user_id, type, amount, wallet_id, category_id, date, created_at, updated_at) VALUES (?, 'expense', 0, ?, ?, '2026-12-01', '2026-01-01', '2026-01-01')",
      ).bind(uid, w1, c1).run(),
    ).rejects.toThrow();

    // transfer with category_id rejected
    await expect(
      env.DB.prepare(
        "INSERT INTO transactions (user_id, type, amount, wallet_id, to_wallet_id, category_id, date, created_at, updated_at) VALUES (?, 'transfer', 1000, ?, ?, ?, '2026-12-01', '2026-01-01', '2026-01-01')",
      ).bind(uid, w1, w1, c1).run(),
    ).rejects.toThrow();

    // income with to_wallet_id rejected
    await expect(
      env.DB.prepare(
        "INSERT INTO recurring_rules (user_id, type, amount, wallet_id, to_wallet_id, category_id, frequency, start_date, next_date, created_at, updated_at) VALUES (?, 'income', 1000, ?, ?, ?, 'monthly', '2026-12-01', '2026-12-01', '2026-01-01', '2026-01-01')",
      ).bind(uid, w1, w1, c1).run(),
    ).rejects.toThrow();
  });
});
