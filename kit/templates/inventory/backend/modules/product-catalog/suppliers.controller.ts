import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import type { SupplierInput } from './product-catalog.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './suppliers.service';

export async function listSuppliersHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  return c.json({ items: await svc.listAllSuppliers(c.env.DB, workspaceId, c.req.query('q') ?? '') });
}

export async function createSupplierHandler(c: JsonCtx<SupplierInput>) {
  const { workspaceId, role } = getAccess(c);
  return c.json(await svc.createNewSupplier(c.env.DB, workspaceId, role, c.req.valid('json')), 201);
}

export async function updateSupplierHandler(c: JsonCtx<Partial<SupplierInput>>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy nhà cung cấp này.');
  return c.json(await svc.updateSupplier(c.env.DB, workspaceId, role, id, c.req.valid('json')));
}

export async function deleteSupplierHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy nhà cung cấp này.');
  await svc.removeSupplier(c.env.DB, workspaceId, role, id);
  return c.json({ ok: true });
}
