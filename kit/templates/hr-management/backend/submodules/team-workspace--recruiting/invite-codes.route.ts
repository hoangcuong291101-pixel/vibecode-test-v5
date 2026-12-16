import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { createInviteCodeSchema, hrChangeMemberRoleSchema } from '../../modules/recruiting/index';
import * as inviteCodes from './invite-codes.controller';

export const hrInviteRoutes = new Hono<AppEnv>()
  .get('/:code', inviteCodes.inspectInvite)
  .post('/:code/join', inviteCodes.joinInvite);

export const hrWorkspaceInviteRoutes = new Hono<AppEnv>()
  .get('/invite-codes', inviteCodes.listInviteCodes)
  .post('/invite-codes', deferJsonValidation(createInviteCodeSchema), inviteCodes.createInviteCode)
  .delete('/invite-codes/:id', validateEmptyBody, inviteCodes.deleteInviteCode);

export const hrMemberRoleRoutes = new Hono<AppEnv>()
  .patch('/workspace/members/:userId', deferJsonValidation(hrChangeMemberRoleSchema), inviteCodes.changeMemberRole);
