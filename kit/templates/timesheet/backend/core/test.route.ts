// Test-only: resets the sample data between end-to-end tests. Answers 404 unless TEST_MODE=1 (never set when deployed).
import { Hono } from 'hono';
import type { AppEnv } from './timesheet-types';
import { BusinessError } from './errors';
import seed from '../db/seed.sql';

export const seedStatements = (sql: string): string => sql.split('\n').filter(line => line && !line.startsWith('--')).join('\n');

export const testRoutes = new Hono<AppEnv>().post('/reset', async c => {
  if (c.env.TEST_MODE !== '1') throw new BusinessError(404, 'Không tìm thấy đường dẫn này.');
  await c.env.DB.exec(seedStatements(seed));
  return c.json({ ok: true });
});
