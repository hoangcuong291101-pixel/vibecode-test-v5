import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { parseOptionalId } from '../../core/pure/common';
import { parsePage } from '../../core/pure/common';
import type {
  AddStockCountLinesInput,
  CreateStockCountInput,
  SaveStockCountLinesInput,
} from './stock.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './stock-counts.service';

export async function listCountsHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const rawStatus = c.req.query('status');
  const status =
    rawStatus === 'draft' || rawStatus === 'balanced' || rawStatus === 'cancelled' ? rawStatus : undefined;
  return c.json(await svc.listCounts(c.env.DB, workspaceId, role, { status, page: parsePage(c.req.query('page')) }));
}

export async function getCountHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.getCount(c.env.DB, workspaceId, role, id));
}

export async function createCountHandler(c: JsonCtx<CreateStockCountInput>) {
  const { workspaceId, userId, role } = getAccess(c);
  return c.json(await svc.createCount(c.env.DB, workspaceId, userId, role, c.req.valid('json')), 201);
}

export async function updateCountNoteHandler(c: JsonCtx<{ note: string }>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.updateCountNote(c.env.DB, workspaceId, role, id, c.req.valid('json').note));
}

export async function addLinesHandler(c: JsonCtx<AddStockCountLinesInput>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.addLines(c.env.DB, workspaceId, role, id, c.req.valid('json')));
}

export async function saveLinesHandler(c: JsonCtx<SaveStockCountLinesInput>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.saveLines(c.env.DB, workspaceId, role, id, c.req.valid('json')));
}

export async function removeLineHandler(c: Context<AppEnv>) {
  const { workspaceId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  const productId = parseOptionalId(c.req.param('productId'));
  if (id === undefined || productId === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.removeLine(c.env.DB, workspaceId, role, id, productId));
}

export async function balanceCountHandler(c: Context<AppEnv>) {
  const { workspaceId, userId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.balanceCount(c.env.DB, workspaceId, userId, role, id));
}

export async function cancelCountHandler(c: Context<AppEnv>) {
  const { workspaceId, userId, role } = getAccess(c);
  const id = parseOptionalId(c.req.param('id'));
  if (id === undefined) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return c.json(await svc.cancelCount(c.env.DB, workspaceId, userId, role, id));
}
