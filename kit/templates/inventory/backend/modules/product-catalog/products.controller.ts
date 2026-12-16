import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import { parsePage } from '../../core/pure/common';
import type { CreateProductInput, UpdateProductInput } from './product-catalog.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './products.service';

export async function listProductsHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const page = parsePage(c.req.query('page'));
  const rawLimit = Number(c.req.query('limit') ?? 20);
  const pageSize = Number.isSafeInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 20;
  const catId = parseOptionalId(c.req.query('categoryId'));
  const rawActive = c.req.query('status');
  const active = rawActive === 'active' || rawActive === 'inactive' || rawActive === 'all' ? rawActive : 'all';
  const rawStock = c.req.query('stock');
  const stock = rawStock === 'low' || rawStock === 'out' || rawStock === 'all' ? rawStock : 'all';

  return c.json(
    await svc.listAllProducts(c.env.DB, workspaceId, role, {
      q: c.req.query('q') ?? '',
      categoryId: catId,
      active,
      stock,
      page,
      pageSize,
    }),
  );
}

export async function getProductHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy sản phẩm này.');
  return c.json(await svc.getProduct(c.env.DB, workspaceId, role, id));
}

export async function createProductHandler(c: JsonCtx<CreateProductInput>) {
  const { workspaceId, role } = getAccess(c);
  return c.json(await svc.createNewProduct(c.env.DB, workspaceId, role, c.req.valid('json')), 201);
}

export async function updateProductHandler(c: JsonCtx<UpdateProductInput>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy sản phẩm này.');
  return c.json(await svc.updateProduct(c.env.DB, workspaceId, role, id, c.req.valid('json')));
}
