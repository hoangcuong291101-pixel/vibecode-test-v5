import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import { getOverviewReport, getSummaryReport } from './reports.service';

export async function overviewReportHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await getOverviewReport(c.env.DB, userId));
}

export async function summaryReportHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await getSummaryReport(c.env.DB, userId, c.req.query()));
}
