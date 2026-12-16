import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { copyBudgetSchema, upsertBudgetSchema } from './budgets.schema';
import {
  copyBudgetsHandler,
  deleteBudgetHandler,
  getBudgetsHandler,
  upsertBudgetHandler,
} from './budgets.controller';

export const budgetRoutes = new Hono<AppEnv>()
  .get('/budgets', getBudgetsHandler)
  .put('/budgets', validateJson(upsertBudgetSchema), upsertBudgetHandler)
  .delete('/budgets/:id', deleteBudgetHandler)
  .post('/budgets/copy', validateJson(copyBudgetSchema), copyBudgetsHandler);
