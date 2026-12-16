import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as ctrl from './reports.controller';

export const reportRoutes = new Hono<AppEnv>()
  .get('/dashboard', ctrl.getDashboardHandler)
  .get('/reports/sales', ctrl.getSalesReportHandler)
  .get('/reports/top-products', ctrl.getTopProductsReportHandler);
