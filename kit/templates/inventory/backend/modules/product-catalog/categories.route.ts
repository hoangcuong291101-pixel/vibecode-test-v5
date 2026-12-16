import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { categorySchema } from './product-catalog.schema';
import * as ctrl from './categories.controller';

export const categoryRoutes = new Hono<AppEnv>()
  .get('/categories', ctrl.listCategoriesHandler)
  .post('/categories', validateJson(categorySchema), ctrl.createCategoryHandler)
  .patch('/categories/:id', validateJson(categorySchema), ctrl.updateCategoryHandler)
  .delete('/categories/:id', ctrl.deleteCategoryHandler);
