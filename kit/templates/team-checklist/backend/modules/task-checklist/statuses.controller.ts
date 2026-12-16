import { getAccess } from '../team-workspace/index';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import type { CreateStatusInput, UpdateStatusInput } from './statuses.schema';
import * as service from './statuses.service';

export async function listStatuses(c: Ctx) {
  return c.json(await service.listStatuses(getAccess(c)));
}

export async function createStatus(c: DeferredJsonCtx<CreateStatusInput>) {
  return c.json(await service.createStatus(getAccess(c), c.req.valid('json')), 201);
}

export async function updateStatus(c: DeferredJsonCtx<UpdateStatusInput>) {
  return c.json(await service.updateStatus(getAccess(c), c.req.param('id') ?? '', c.req.valid('json')));
}

export async function deleteStatus(c: Ctx) {
  await service.deleteStatus(getAccess(c), c.req.param('id') ?? '');
  return c.json({ ok: true });
}
