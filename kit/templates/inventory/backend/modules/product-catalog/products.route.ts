import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createProductSchema, updateProductSchema } from './product-catalog.schema';
import * as ctrl from './products.controller';

export const productRoutes = new Hono<AppEnv>()
  .get('/products', ctrl.listProductsHandler)
  .post('/products', validateJson(createProductSchema), ctrl.createProductHandler)
  .get('/products/:id', ctrl.getProductHandler)
  .patch('/products/:id', validateJson(updateProductSchema), ctrl.updateProductHandler);
