import { changeRoleInputSchema, createWorkspaceSchema, deleteWorkspaceSchema, transferOwnershipSchema, updateWorkspaceSchema } from 'backend/contract';
import { inviteLookupSchema, inviteRequestSchema } from 'backend/contract';
import { request, requestJson, toQuery } from './client';
import type { Invitation, InvitationIdentity, LabelColor, Member, Ok, TeamInvitation, Workspace } from './types';

// Personal routes (no X-Workspace-Id).
export const listWorkspaces = (scope?: 'managed') =>
  request<{ items: Workspace[] }>('GET', `/workspaces${toQuery({ scope })}`).then((result) => result.items);

export const createWorkspace = (input: { name: string; color: LabelColor }) => requestJson<Workspace>('POST', '/workspaces', createWorkspaceSchema, input);

// Team routes (X-Workspace-Id is set from workspaceId).
export const getWorkspace = (workspaceId: number) => request<Workspace>('GET', '/workspace', undefined, { workspaceId });

export const updateWorkspace = (workspaceId: number, input: { name?: string; color?: LabelColor }) =>
  requestJson<Workspace>('PATCH', '/workspace', updateWorkspaceSchema, input, { workspaceId });

export const deleteWorkspace = (workspaceId: number, confirmName: string) =>
  requestJson<Ok>('DELETE', '/workspace', deleteWorkspaceSchema, { confirmName }, { workspaceId });

export const listMembers = (workspaceId: number) =>
  request<{ items: Member[] }>('GET', '/workspace/members', undefined, { workspaceId }).then((result) => result.items);

export const changeMemberRole = (workspaceId: number, userId: number, role: string) =>
  requestJson<Member>('PATCH', `/workspace/members/${userId}`, changeRoleInputSchema, { role }, { workspaceId });

export const transferOwnership = (workspaceId: number, userId: number) =>
  requestJson<Ok>('POST', '/workspace/transfer-ownership', transferOwnershipSchema, { userId }, { workspaceId });

// Removes a member; with your own userId it means "leave the team".
export const removeMember = (workspaceId: number, userId: number) =>
  request<Ok>('DELETE', `/workspace/members/${userId}`, undefined, { workspaceId });

// Accounts created by the team (invite.manage to create, member.manage to reset the password or lock).
export const createMemberAccount = (workspaceId: number, input: { username: string; displayName: string; password: string; role: string }) =>
  request<Member>('POST', '/workspace/accounts', input, { workspaceId });

export const resetMemberPassword = (workspaceId: number, userId: number, password: string) =>
  request<Ok>('PUT', `/workspace/accounts/${userId}/password`, { password }, { workspaceId });

export const setMemberAccountStatus = (workspaceId: number, userId: number, disabled: boolean) =>
  request<unknown>('PATCH', `/workspace/accounts/${userId}`, { disabled }, { workspaceId });

export const listTeamInvitations = (workspaceId: number) =>
  request<{ items: TeamInvitation[] }>('GET', '/workspace/invitations', undefined, { workspaceId }).then((result) => result.items);

export const inviteToTeam = (workspaceId: number, username: string) =>
  requestJson<Invitation>('POST', '/workspace/invitations', inviteRequestSchema, { username }, { workspaceId });

export const lookupInvitee = (workspaceId: number, username: string) =>
  requestJson<InvitationIdentity>('POST', '/workspace/invitations/lookup', inviteLookupSchema, { username }, { workspaceId });

export const inviteToTeamBatch = (workspaceId: number, usernames: string[]) =>
  requestJson<{ items: TeamInvitation[] }>('POST', '/workspace/invitations', inviteRequestSchema, { usernames }, { workspaceId });

export const revokeInvitation = (workspaceId: number, invitationId: number) =>
  request<Ok>('DELETE', `/workspace/invitations/${invitationId}`, undefined, { workspaceId });
