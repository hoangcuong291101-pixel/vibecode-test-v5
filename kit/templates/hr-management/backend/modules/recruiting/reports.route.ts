import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as reports from './reports.controller';

export const reportRoutes = new Hono<AppEnv>()
  .get('/reports/overview', reports.getOverview);

export const searchRoutes = new Hono<AppEnv>()
  .get('/search', reports.search);

export const candidateExportRoutes = new Hono<AppEnv>()
  .get('/exports/candidates.csv', reports.exportCandidates);
