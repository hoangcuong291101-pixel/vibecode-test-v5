import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createRecurringSchema, updateRecurringSchema } from './recurring.schema';
import {
  createRecurringHandler,
  deleteRecurringHandler,
  listRecurringHandler,
  runRecurringHandler,
  updateRecurringHandler,
} from './recurring.controller';

export const recurringRoutes = new Hono<AppEnv>()
  .get('/recurring', listRecurringHandler)
  .post('/recurring', validateJson(createRecurringSchema), createRecurringHandler)
  .post('/recurring/run', runRecurringHandler)
  .patch('/recurring/:id', validateJson(updateRecurringSchema), updateRecurringHandler)
  .delete('/recurring/:id', deleteRecurringHandler);
