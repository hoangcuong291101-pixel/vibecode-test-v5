import { CreateFollowUpSchema, UpdateFollowUpSchema, type FollowUpTab } from 'backend/contract';
import { request, requestJson, toQuery } from '../../core/api/client';
import type { Ok } from '../../core/api/types';

export type FollowUpDto = {
  id: number;
  contactId: number;
  contactName: string;
  contactCompany: string;
  ownerId: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  title: string;
  dueDate: string;
  dueTime: string;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpListResponse = {
  items: FollowUpDto[];
  counts: Record<FollowUpTab, number>;
};

export const listFollowUps = (workspaceId: number, tab: FollowUpTab, ownerId?: number) =>
  request<FollowUpListResponse>('GET', `/workspace/follow-ups${toQuery({ tab, ownerId })}`, undefined, { workspaceId });

export const listFollowUpsByContact = (workspaceId: number, contactId: number) =>
  request<{ items: FollowUpDto[] }>('GET', `/workspace/contacts/${contactId}/follow-ups`, undefined, { workspaceId }).then((r) => r.items);

export const createFollowUp = (
  workspaceId: number,
  input: { contactId: number; title: string; dueDate: string; dueTime?: string; ownerId?: number },
) => requestJson<FollowUpDto>('POST', '/workspace/follow-ups', CreateFollowUpSchema, input, { workspaceId });

export const updateFollowUp = (
  workspaceId: number,
  id: number,
  input: { contactId?: number; title?: string; dueDate?: string; dueTime?: string; ownerId?: number; done?: boolean },
) => requestJson<FollowUpDto>('PATCH', `/workspace/follow-ups/${id}`, UpdateFollowUpSchema, input, { workspaceId });

export const deleteFollowUp = (workspaceId: number, id: number) =>
  request<Ok>('DELETE', `/workspace/follow-ups/${id}`, undefined, { workspaceId });
