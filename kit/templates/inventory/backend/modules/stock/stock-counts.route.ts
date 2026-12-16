import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import {
  addStockCountLinesSchema,
  createStockCountSchema,
  saveStockCountLinesSchema,
  updateStockCountSchema,
} from './stock.schema';
import * as ctrl from './stock-counts.controller';

export const stockCountRoutes = new Hono<AppEnv>()
  .get('/stock-counts', ctrl.listCountsHandler)
  .post('/stock-counts', validateJson(createStockCountSchema), ctrl.createCountHandler)
  .get('/stock-counts/:id', ctrl.getCountHandler)
  .patch('/stock-counts/:id', validateJson(updateStockCountSchema), ctrl.updateCountNoteHandler)
  .post('/stock-counts/:id/lines', validateJson(addStockCountLinesSchema), ctrl.addLinesHandler)
  .put('/stock-counts/:id/lines', validateJson(saveStockCountLinesSchema), ctrl.saveLinesHandler)
  .delete('/stock-counts/:id/lines/:productId', ctrl.removeLineHandler)
  .post('/stock-counts/:id/balance', ctrl.balanceCountHandler)
  .post('/stock-counts/:id/cancel', ctrl.cancelCountHandler);
