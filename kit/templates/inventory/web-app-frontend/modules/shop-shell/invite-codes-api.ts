import type { OpenInvite } from 'backend/contract';
import { request } from '../../core/api/client';
import type { Workspace } from '../../core/api/types';

export const getOpenInvite = (workspaceId: number) =>
  request<OpenInvite>('GET', '/workspace/invite', undefined, { workspaceId });

export const renewOpenInvite = (workspaceId: number) =>
  request<OpenInvite>('POST', '/workspace/invite', undefined, { workspaceId });

export const joinInvite = (code: string) =>
  request<{ workspace: Workspace }>('POST', `/invites/${encodeURIComponent(code)}/join`);
