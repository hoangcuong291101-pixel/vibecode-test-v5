import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { cancelOrderSchema, createOrderSchema } from './orders.schema';
import * as ctrl from './orders.controller';

export const orderRoutes = new Hono<AppEnv>()
  .get('/orders', ctrl.listOrdersHandler)
  .post('/orders', validateJson(createOrderSchema), ctrl.createOrderHandler)
  .get('/orders/:id', ctrl.getOrderHandler)
  .post('/orders/:id/cancel', validateJson(cancelOrderSchema), ctrl.cancelOrderHandler);
