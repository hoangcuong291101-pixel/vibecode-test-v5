import { currentUser, idParam, type Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import { getAccess } from '../../modules/team-workspace/index';
import type { CreateInviteCodeInput, HrChangeMemberRoleInput } from '../../modules/recruiting/index';
import * as inviteCodesService from './invite-codes.service';

export async function listInviteCodes(c: Ctx) {
  return c.json(await inviteCodesService.listInviteCodes(getAccess(c)));
}

export async function createInviteCode(c: DeferredJsonCtx<CreateInviteCodeInput>) {
  return c.json(await inviteCodesService.createInviteCode(getAccess(c), c.req.valid('json')), 201);
}

export async function deleteInviteCode(c: Ctx) {
  await inviteCodesService.deleteInviteCode(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function inspectInvite(c: Ctx) {
  return c.json(await inviteCodesService.inspectInviteCode(c.env.DB, idParam(c, 'code')));
}

export async function joinInvite(c: Ctx) {
  return c.json(await inviteCodesService.joinByInviteCode(c.env.DB, currentUser(c), idParam(c, 'code')));
}

export async function changeMemberRole(c: DeferredJsonCtx<HrChangeMemberRoleInput>) {
  const { role } = c.req.valid('json')();
  return c.json(await inviteCodesService.changeMemberRoleHr(getAccess(c), idParam(c, 'userId'), role));
}
