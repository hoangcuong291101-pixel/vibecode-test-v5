// LAYER 2 · controllers: workspaces (personal list/create) and the current workspace (header-scoped).
import { getAccess } from './workspace.middleware';
import * as workspacesService from './workspace.service';
import { currentUser, idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx, JsonCtx } from '../../core/middleware/validate.middleware';
import type { CreateWorkspaceInput, UpdateWorkspaceInput, DeleteWorkspaceInput, ChangeMemberRoleInput } from './workspaces.schema';
import type { CreateMemberAccountInput, MemberAccountStatusInput, MemberPasswordInput } from './workspaces.schema';
import type { TransferOwnershipInput } from './workspaces.schema';

export async function listWorkspaces(c: Ctx) {
  return c.json(await workspacesService.listWorkspaces(c.env.DB, currentUser(c), c.req.query('scope')));
}

export async function createWorkspace(c: JsonCtx<CreateWorkspaceInput>) {
  return c.json(await workspacesService.createWorkspace(c.env.DB, currentUser(c), c.req.valid('json')), 201);
}

export async function getWorkspace(c: Ctx) {
  return c.json(await workspacesService.getWorkspace(getAccess(c)));
}

export async function updateWorkspace(c: DeferredJsonCtx<UpdateWorkspaceInput>) {
  return c.json(await workspacesService.updateWorkspace(getAccess(c), c.req.valid('json')));
}

export async function deleteWorkspace(c: DeferredJsonCtx<DeleteWorkspaceInput>) {
  await workspacesService.deleteWorkspace(getAccess(c), c.req.valid('json'));
  return c.json({ ok: true });
}

export async function listMembers(c: Ctx) {
  return c.json(await workspacesService.listMembers(getAccess(c)));
}

export async function changeMemberRole(c: DeferredJsonCtx<ChangeMemberRoleInput>) {
  return c.json(await workspacesService.changeMemberRole(getAccess(c), idParam(c, 'userId'), c.req.valid('json')));
}

export async function removeMember(c: Ctx) {
  await workspacesService.removeMember(getAccess(c), idParam(c, 'userId'));
  return c.json({ ok: true });
}

export async function transferOwnership(c: DeferredJsonCtx<TransferOwnershipInput>) {
  await workspacesService.transferOwnership(getAccess(c), c.req.valid('json'));
  return c.json({ ok: true });
}

export async function createMemberAccount(c: DeferredJsonCtx<CreateMemberAccountInput>) {
  return c.json(await workspacesService.createMemberAccount(getAccess(c), c.req.valid('json')), 201);
}

export async function resetMemberPassword(c: DeferredJsonCtx<MemberPasswordInput>) {
  await workspacesService.resetMemberPassword(getAccess(c), idParam(c, 'userId'), c.req.valid('json'));
  return c.json({ ok: true });
}

export async function setMemberAccountStatus(c: DeferredJsonCtx<MemberAccountStatusInput>) {
  return c.json(await workspacesService.setMemberAccountStatus(getAccess(c), idParam(c, 'userId'), c.req.valid('json')));
}
