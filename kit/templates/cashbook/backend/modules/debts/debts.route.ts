import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createDebtSchema, createPaymentSchema, updateDebtSchema } from './debts.schema';
import {
  addDebtPaymentHandler,
  createDebtHandler,
  deleteDebtHandler,
  getDebtHandler,
  listDebtsHandler,
  removeDebtPaymentHandler,
  updateDebtHandler,
} from './debts.controller';

export const debtRoutes = new Hono<AppEnv>()
  .get('/debts', listDebtsHandler)
  .post('/debts', validateJson(createDebtSchema), createDebtHandler)
  .get('/debts/:id', getDebtHandler)
  .patch('/debts/:id', validateJson(updateDebtSchema), updateDebtHandler)
  .delete('/debts/:id', deleteDebtHandler)
  .post('/debts/:id/payments', validateJson(createPaymentSchema), addDebtPaymentHandler)
  .delete('/debts/:id/payments/:txId', removeDebtPaymentHandler);
