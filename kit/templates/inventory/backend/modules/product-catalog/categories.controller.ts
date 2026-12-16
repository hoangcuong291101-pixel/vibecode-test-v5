import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import type { CategoryInput } from './product-catalog.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './categories.service';

export async function listCategoriesHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  return c.json({ items: await svc.listAllCategories(c.env.DB, workspaceId) });
}

export async function createCategoryHandler(c: JsonCtx<CategoryInput>) {
  const { workspaceId, role } = getAccess(c);
  return c.json(await svc.createNewCategory(c.env.DB, workspaceId, role, c.req.valid('json').name), 201);
}

export async function updateCategoryHandler(c: JsonCtx<CategoryInput>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy danh mục này.');
  return c.json(await svc.renameCategory(c.env.DB, workspaceId, role, id, c.req.valid('json').name));
}

export async function deleteCategoryHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy danh mục này.');
  await svc.removeCategory(c.env.DB, workspaceId, role, id);
  return c.json({ ok: true });
}
