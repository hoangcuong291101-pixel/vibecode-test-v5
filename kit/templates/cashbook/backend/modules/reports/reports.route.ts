import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { overviewReportHandler, summaryReportHandler } from './reports.controller';

export const reportRoutes = new Hono<AppEnv>()
  .get('/reports/overview', overviewReportHandler)
  .get('/reports/summary', summaryReportHandler);
