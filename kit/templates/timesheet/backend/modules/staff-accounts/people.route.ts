// LAYER 1 · routes: employee profiles and accounts (#/people, O1).
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import { createHandler, listHandler, updateHandler } from './people.controller';

export const peopleRoutes = new Hono<AppEnv>()
  .use('/people', requireAdmin)
  .use('/people/*', requireAdmin)
  .get('/people', listHandler)
  .post('/people', createHandler)
  .patch('/people/:id', updateHandler);
