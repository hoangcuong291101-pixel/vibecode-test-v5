import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import { parsePage } from '../../core/pure/common';
import type { CreateStockDocInput } from './stock.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './stock.service';

export async function listDocsHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const rawType = c.req.query('type');
  const type = rawType === 'in' || rawType === 'out' ? rawType : undefined;
  const rawStatus = c.req.query('status');
  const status = rawStatus === 'done' || rawStatus === 'cancelled' ? rawStatus : undefined;
  return c.json(
    await svc.listDocs(c.env.DB, workspaceId, role, {
      type,
      status,
      q: c.req.query('q') ?? '',
      from: c.req.query('from'),
      to: c.req.query('to'),
      page: parsePage(c.req.query('page')),
    }),
  );
}

export async function getDocHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu này.');
  return c.json(await svc.getDoc(c.env.DB, workspaceId, role, id));
}

export async function createDocHandler(c: JsonCtx<CreateStockDocInput>) {
  const { workspaceId, userId, role } = getAccess(c);
  return c.json(await svc.createDoc(c.env.DB, workspaceId, userId, role, c.req.valid('json')), 201);
}

export async function cancelDocHandler(c: JsonCtx<{ reason: string }>) {
  const { workspaceId, userId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu này.');
  return c.json(await svc.cancelDoc(c.env.DB, workspaceId, userId, role, id, c.req.valid('json').reason));
}

export async function listMovementsHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  return c.json(
    await svc.listMovements(c.env.DB, workspaceId, {
      productId: parseOptionalId(c.req.query('productId')),
      from: c.req.query('from'),
      to: c.req.query('to'),
      page: parsePage(c.req.query('page')),
    }),
  );
}

export async function getLowStockHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  return c.json(await svc.getLowStock(c.env.DB, workspaceId));
}

export async function exportStockCsvHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const csv = await svc.exportStockCsv(c.env.DB, workspaceId, role);
  const day = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return new Response(csv, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="ton-kho-${day}.csv"`,
    },
  });
}
