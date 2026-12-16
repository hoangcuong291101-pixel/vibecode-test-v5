// LAYER 2 · controllers: labels of the current workspace.
import { getAccess } from '../team-workspace/index';
import * as labelsService from './labels.service';
import { idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import type { CreateLabelInput, UpdateLabelInput } from './labels.schema';

export async function listLabels(c: Ctx) {
  return c.json(await labelsService.listLabels(getAccess(c)));
}

export async function createLabel(c: DeferredJsonCtx<CreateLabelInput>) {
  return c.json(await labelsService.createLabel(getAccess(c), c.req.valid('json')), 201);
}

export async function updateLabel(c: DeferredJsonCtx<UpdateLabelInput>) {
  return c.json(await labelsService.updateLabel(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteLabel(c: Ctx) {
  await labelsService.deleteLabel(getAccess(c), idParam(c));
  return c.json({ ok: true });
}
