import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { cancelStockDocSchema, createStockDocSchema } from './stock.schema';
import * as ctrl from './stock.controller';

export const stockRoutes = new Hono<AppEnv>()
  .get('/stock-docs', ctrl.listDocsHandler)
  .post('/stock-docs', validateJson(createStockDocSchema), ctrl.createDocHandler)
  .get('/stock-docs/:id', ctrl.getDocHandler)
  .post('/stock-docs/:id/cancel', validateJson(cancelStockDocSchema), ctrl.cancelDocHandler)
  .get('/stock/movements', ctrl.listMovementsHandler)
  .get('/stock/low', ctrl.getLowStockHandler)
  .get('/stock/export.csv', ctrl.exportStockCsvHandler);
