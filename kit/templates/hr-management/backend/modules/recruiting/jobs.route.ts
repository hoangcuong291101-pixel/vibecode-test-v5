import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { jobBodySchema, jobMembersSchema, jobStatusSchema } from "./jobs.schema";
import * as jobs from './jobs.controller';

export const jobRoutes = new Hono<AppEnv>()
  .get('/jobs', jobs.listJobs)
  .post('/jobs', deferJsonValidation(jobBodySchema), jobs.createJob)
  .get('/jobs/:id', jobs.getJob)
  .patch('/jobs/:id', deferJsonValidation(jobBodySchema), jobs.updateJob)
  .post('/jobs/:id/status', deferJsonValidation(jobStatusSchema), jobs.changeStatus)
  .put('/jobs/:id/members', deferJsonValidation(jobMembersSchema), jobs.updateMembers)
  .delete('/jobs/:id', validateEmptyBody, jobs.deleteJob);
