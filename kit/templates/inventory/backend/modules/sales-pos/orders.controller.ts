import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import { parsePage } from '../../core/pure/common';
import type { CancelOrderInput, CreateOrderInput } from './orders.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './orders.service';

export async function listOrdersHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const rawStatus = c.req.query('status');
  const status = rawStatus === 'done' || rawStatus === 'cancelled' ? rawStatus : undefined;
  return c.json(
    await svc.listAllOrders(c.env.DB, workspaceId, role, {
      status,
      q: c.req.query('q') ?? '',
      customerId: parseOptionalId(c.req.query('customerId')),
      from: c.req.query('from'),
      to: c.req.query('to'),
      page: parsePage(c.req.query('page')),
    }),
  );
}

export async function getOrderHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy đơn hàng này.');
  return c.json(await svc.getOrder(c.env.DB, workspaceId, role, id));
}

export async function createOrderHandler(c: JsonCtx<CreateOrderInput>) {
  const { workspaceId, userId, role } = getAccess(c);
  return c.json(await svc.createOrder(c.env.DB, workspaceId, userId, role, c.req.valid('json')), 201);
}

export async function cancelOrderHandler(c: JsonCtx<CancelOrderInput>) {
  const { workspaceId, userId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy đơn hàng này.');
  return c.json(await svc.cancelOrder(c.env.DB, workspaceId, userId, role, id, c.req.valid('json').reason));
}
