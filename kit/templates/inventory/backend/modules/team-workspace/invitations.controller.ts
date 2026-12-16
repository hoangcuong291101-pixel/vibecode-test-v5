// LAYER 2 · controllers: invitations (incoming for the caller; sending and revoking inside a workspace).
import { getAccess } from './workspace.middleware';
import * as invitationsService from './invitations.service';
import { currentUser, idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import type { InviteRequest, RespondInput } from './invitations.schema';
import { requirePermission } from './workspace.service';

export async function listIncoming(c: Ctx) {
  return c.json(await invitationsService.listIncoming(c.env.DB, currentUser(c)));
}

export async function respond(c: DeferredJsonCtx<RespondInput>) {
  return c.json(await invitationsService.respond(c.env.DB, currentUser(c), idParam(c), c.req.valid('json')));
}

export async function listForWorkspace(c: Ctx) {
  c.header('Cache-Control', 'no-store');
  return c.json(await invitationsService.listForWorkspace(getAccess(c)));
}

export async function invite(c: DeferredJsonCtx<InviteRequest>) {
  const access = getAccess(c);
  requirePermission(access, 'invite.manage');
  const input = c.req.valid('json')();
  c.header('Cache-Control', 'no-store');
  if ('usernames' in input) return c.json(await invitationsService.inviteBatch(access, input.usernames), 201);
  return c.json(await invitationsService.invite(access, () => input), 201);
}

export async function lookup(c: DeferredJsonCtx<{ username: string }>) {
  return c.json(await invitationsService.lookup(getAccess(c), c.req.valid('json')));
}

export async function revoke(c: Ctx) {
  await invitationsService.revoke(getAccess(c), idParam(c));
  return c.json({ ok: true });
}
