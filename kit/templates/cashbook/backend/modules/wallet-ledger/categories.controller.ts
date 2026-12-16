import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import { CATEGORY_KINDS } from './categories.schema';
import type { CategoryKind, CreateCategoryInput, UpdateCategoryInput } from './categories.schema';
import { BusinessError } from '../../core/errors';
import { createCategory, deleteCategory, listCategories, updateCategory } from './categories.service';

export async function listCategoriesHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const kindParam = c.req.query('kind');
  let kind: CategoryKind | undefined;
  if (kindParam) {
    if (!(CATEGORY_KINDS as readonly string[]).includes(kindParam)) {
      throw new BusinessError(400, 'Loại hạng mục không hợp lệ.');
    }
    kind = kindParam as CategoryKind;
  }
  return c.json({ items: await listCategories(c.env.DB, userId, kind) });
}

export async function createCategoryHandler(c: JsonCtx<CreateCategoryInput>) {
  const userId = getCurrentUserId(c)!;
  const cat = await createCategory(c.env.DB, userId, c.req.valid('json'));
  return c.json(cat, 201);
}

export async function updateCategoryHandler(c: JsonCtx<UpdateCategoryInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy hạng mục này.');
  const cat = await updateCategory(c.env.DB, userId, id, c.req.valid('json'));
  return c.json(cat);
}

export async function deleteCategoryHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy hạng mục này.');
  await deleteCategory(c.env.DB, userId, id);
  return c.json({ ok: true });
}
