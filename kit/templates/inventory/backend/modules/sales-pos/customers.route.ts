import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createCustomerSchema, updateCustomerSchema } from './customers.schema';
import * as ctrl from './customers.controller';

export const customerRoutes = new Hono<AppEnv>()
  .get('/customers', ctrl.listCustomersHandler)
  .post('/customers', validateJson(createCustomerSchema), ctrl.createCustomerHandler)
  .get('/customers/:id', ctrl.getCustomerHandler)
  .patch('/customers/:id', validateJson(updateCustomerSchema), ctrl.updateCustomerHandler)
  .delete('/customers/:id', ctrl.deleteCustomerHandler);
