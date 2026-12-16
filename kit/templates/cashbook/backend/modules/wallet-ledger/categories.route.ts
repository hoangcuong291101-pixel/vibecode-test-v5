import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { createCategorySchema, updateCategorySchema } from './categories.schema';
import {
  createCategoryHandler,
  deleteCategoryHandler,
  listCategoriesHandler,
  updateCategoryHandler,
} from './categories.controller';

export const categoryRoutes = new Hono<AppEnv>()
  .get('/categories', listCategoriesHandler)
  .post('/categories', validateJson(createCategorySchema), createCategoryHandler)
  .patch('/categories/:id', validateJson(updateCategorySchema), updateCategoryHandler)
  .delete('/categories/:id', deleteCategoryHandler);
