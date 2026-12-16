import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { supplierSchema, updateSupplierSchema } from './product-catalog.schema';
import * as ctrl from './suppliers.controller';

export const supplierRoutes = new Hono<AppEnv>()
  .get('/suppliers', ctrl.listSuppliersHandler)
  .post('/suppliers', validateJson(supplierSchema), ctrl.createSupplierHandler)
  .patch('/suppliers/:id', validateJson(updateSupplierSchema), ctrl.updateSupplierHandler)
  .delete('/suppliers/:id', ctrl.deleteSupplierHandler);
