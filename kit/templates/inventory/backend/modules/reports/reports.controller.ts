import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getAccess } from '../team-workspace/index';
import * as svc from './reports.service';

export async function getDashboardHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  return c.json(await svc.getDashboard(c.env.DB, workspaceId, role, c.req.query('from'), c.req.query('to')));
}

export async function getSalesReportHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  return c.json(
    await svc.getSalesReport(
      c.env.DB,
      workspaceId,
      role,
      c.req.query('from'),
      c.req.query('to'),
      c.req.query('bucket'),
    ),
  );
}

export async function getTopProductsReportHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const by = c.req.query('by') === 'qty' ? 'qty' : 'revenue';
  const limit = Number(c.req.query('limit') ?? 10);
  return c.json(
    await svc.getTopProductsReport(c.env.DB, workspaceId, role, {
      from: c.req.query('from'),
      to: c.req.query('to'),
      by,
      limit: Number.isSafeInteger(limit) ? limit : 10,
    }),
  );
}
