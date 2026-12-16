import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as invitations from './invitations.controller';
import * as workspaces from './workspace.controller';
import { deferJsonValidation, validateRequestJson, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { createWorkspaceSchema, updateWorkspaceSchema, deleteWorkspaceSchema, changeRoleInputSchema, transferOwnershipSchema, createMemberAccountSchema, memberPasswordSchema, memberAccountStatusSchema } from './workspaces.schema';
import { inviteLookupSchema, inviteRequestSchema, respondSchema } from './invitations.schema';

export const workspacePersonalRoutes = new Hono<AppEnv>()
  .get('/workspaces', workspaces.listWorkspaces)
  .post('/workspaces', validateRequestJson(createWorkspaceSchema), workspaces.createWorkspace)
  .get('/invitations', invitations.listIncoming)
  .patch('/invitations/:id', deferJsonValidation(respondSchema), invitations.respond);

export const workspaceScopedRoutes = new Hono<AppEnv>()
  .get('/workspace', workspaces.getWorkspace)
  .patch('/workspace', deferJsonValidation(updateWorkspaceSchema), workspaces.updateWorkspace)
  .delete('/workspace', deferJsonValidation(deleteWorkspaceSchema, true), workspaces.deleteWorkspace)
  .get('/workspace/members', workspaces.listMembers)
  .patch('/workspace/members/:userId', deferJsonValidation(changeRoleInputSchema), workspaces.changeMemberRole)
  .delete('/workspace/members/:userId', validateEmptyBody, workspaces.removeMember)
  .post('/workspace/transfer-ownership', deferJsonValidation(transferOwnershipSchema), workspaces.transferOwnership)
  .post('/workspace/accounts', deferJsonValidation(createMemberAccountSchema), workspaces.createMemberAccount)
  .put('/workspace/accounts/:userId/password', deferJsonValidation(memberPasswordSchema), workspaces.resetMemberPassword)
  .patch('/workspace/accounts/:userId', deferJsonValidation(memberAccountStatusSchema), workspaces.setMemberAccountStatus)
  .get('/workspace/invitations', invitations.listForWorkspace)
  .post('/workspace/invitations', deferJsonValidation(inviteRequestSchema), invitations.invite)
  .post('/workspace/invitations/lookup', deferJsonValidation(inviteLookupSchema), invitations.lookup)
  .delete('/workspace/invitations/:id', validateEmptyBody, invitations.revoke);
