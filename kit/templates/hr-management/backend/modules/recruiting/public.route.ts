import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as publicCtrl from './public.controller';

export const publicCareersRoutes = new Hono<AppEnv>()
  .get('/public/careers/:slug', publicCtrl.getCareers)
  .get('/public/careers/:slug/jobs/:jobId', publicCtrl.getJob)
  .post('/public/careers/:slug/jobs/:jobId/apply', publicCtrl.applyJob);
