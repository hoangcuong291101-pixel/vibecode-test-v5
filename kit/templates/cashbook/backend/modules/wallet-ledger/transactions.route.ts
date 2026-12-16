import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createTransactionSchema, updateTransactionSchema } from './transactions.schema';
import {
  createTransactionHandler,
  deleteTransactionHandler,
  exportTransactionsHandler,
  getTransactionHandler,
  listTransactionsHandler,
  updateTransactionHandler,
} from './transactions.controller';

export const transactionRoutes = new Hono<AppEnv>()
  .get('/transactions', listTransactionsHandler)
  .get('/transactions/export', exportTransactionsHandler)
  .get('/transactions/:id', getTransactionHandler)
  .post('/transactions', validateJson(createTransactionSchema), createTransactionHandler)
  .patch('/transactions/:id', validateJson(updateTransactionSchema), updateTransactionHandler)
  .delete('/transactions/:id', deleteTransactionHandler);
