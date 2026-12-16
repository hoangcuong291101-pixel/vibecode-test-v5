import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import { parsePage } from '../../core/pure/common';
import type { CreateCustomerInput, UpdateCustomerInput } from './customers.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './customers.service';

export async function listCustomersHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  const page = parsePage(c.req.query('page'));
  const rawLimit = Number(c.req.query('limit') ?? 20);
  const pageSize = Number.isSafeInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 20 ? rawLimit : 20;
  const rawSort = c.req.query('sort');
  const sort = rawSort === 'recent' || rawSort === 'name' || rawSort === 'spent' ? rawSort : 'spent';
  return c.json(
    await svc.listAllCustomers(c.env.DB, workspaceId, {
      q: c.req.query('q') ?? '',
      sort,
      page,
      pageSize,
    }),
  );
}

export async function getCustomerHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  return c.json(await svc.getCustomer(c.env.DB, workspaceId, id));
}

export async function createCustomerHandler(c: JsonCtx<CreateCustomerInput>) {
  const { workspaceId, userId } = getAccess(c);
  return c.json(await svc.createNewCustomer(c.env.DB, workspaceId, userId, c.req.valid('json')), 201);
}

export async function updateCustomerHandler(c: JsonCtx<UpdateCustomerInput>) {
  const { workspaceId } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  return c.json(await svc.updateCustomer(c.env.DB, workspaceId, id, c.req.valid('json')));
}

export async function deleteCustomerHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  await svc.removeCustomer(c.env.DB, workspaceId, role, id);
  return c.json({ ok: true });
}
