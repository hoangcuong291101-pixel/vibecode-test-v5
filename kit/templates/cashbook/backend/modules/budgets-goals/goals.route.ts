import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createGoalSchema, goalMoneySchema, updateGoalSchema } from './goals.schema';
import {
  contributeGoalHandler,
  createGoalHandler,
  deleteGoalHandler,
  getGoalHistoryHandler,
  listGoalsHandler,
  updateGoalHandler,
  withdrawGoalHandler,
} from './goals.controller';

export const goalRoutes = new Hono<AppEnv>()
  .get('/goals', listGoalsHandler)
  .post('/goals', validateJson(createGoalSchema), createGoalHandler)
  .patch('/goals/:id', validateJson(updateGoalSchema), updateGoalHandler)
  .delete('/goals/:id', deleteGoalHandler)
  .post('/goals/:id/contribute', validateJson(goalMoneySchema), contributeGoalHandler)
  .post('/goals/:id/withdraw', validateJson(goalMoneySchema), withdrawGoalHandler)
  .get('/goals/:id/history', getGoalHistoryHandler);
