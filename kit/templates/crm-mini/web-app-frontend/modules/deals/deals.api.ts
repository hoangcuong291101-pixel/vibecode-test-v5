import {
  CreateCommentSchema,
  CreateDealSchema,
  CreateStageSchema,
  MoveDealSchema,
  ReorderStagesSchema,
  UpdateCommentSchema,
  UpdateDealSchema,
  UpdateStageSchema,
  type StageKind,
} from 'backend/contract';
import { request, requestJson, toQuery } from '../../core/api/client';
import type { Ok } from '../../core/api/types';

export type StageDto = {
  id: number;
  name: string;
  kind: StageKind;
  position: number;
};

export type DealDto = {
  id: number;
  contactId: number;
  contactName: string;
  contactCompany: string;
  stageId: number;
  stageName: string;
  stageKind: StageKind;
  title: string;
  value: number;
  expectedCloseDate: string;
  note: string;
  position: number;
  ownerId: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BoardColumnDto = StageDto & {
  count: number;
  totalValue: number;
  deals: DealDto[];
};

export type DealCommentDto = {
  id: number;
  dealId: number;
  authorId: number;
  authorName: string;
  authorAvatarUrl: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export const listStages = (workspaceId: number) =>
  request<{ items: StageDto[] }>('GET', '/workspace/deal-stages', undefined, { workspaceId }).then((r) => r.items);

export const createStage = (workspaceId: number, name: string) =>
  requestJson<StageDto>('POST', '/workspace/deal-stages', CreateStageSchema, { name }, { workspaceId });

export const updateStage = (workspaceId: number, stageId: number, name: string) =>
  requestJson<StageDto>('PATCH', `/workspace/deal-stages/${stageId}`, UpdateStageSchema, { name }, { workspaceId });

export const deleteStage = (workspaceId: number, stageId: number) =>
  request<Ok>('DELETE', `/workspace/deal-stages/${stageId}`, undefined, { workspaceId });

export const reorderStages = (workspaceId: number, stageIds: number[]) =>
  requestJson<{ items: StageDto[] }>('PUT', '/workspace/deal-stages/reorder', ReorderStagesSchema, { stageIds }, { workspaceId }).then((r) => r.items);

export const getDealsBoard = (workspaceId: number, filters: { q?: string; ownerId?: number } = {}) =>
  request<{ columns: BoardColumnDto[] }>('GET', `/workspace/deals/board${toQuery(filters)}`, undefined, { workspaceId }).then((r) => r.columns);

export const listDealsByContact = (workspaceId: number, contactId: number) =>
  request<{ items: DealDto[] }>('GET', `/workspace/contacts/${contactId}/deals`, undefined, { workspaceId }).then((r) => r.items);

export const getDeal = (workspaceId: number, dealId: number) =>
  request<DealDto>('GET', `/workspace/deals/${dealId}`, undefined, { workspaceId });

export const createDeal = (
  workspaceId: number,
  input: { contactId: number; stageId?: number; title: string; value?: number; expectedCloseDate?: string; note?: string; ownerId?: number },
) => requestJson<DealDto>('POST', '/workspace/deals', CreateDealSchema, input, { workspaceId });

export const updateDeal = (
  workspaceId: number,
  dealId: number,
  input: { contactId?: number; title?: string; value?: number; expectedCloseDate?: string; note?: string; ownerId?: number },
) => requestJson<DealDto>('PATCH', `/workspace/deals/${dealId}`, UpdateDealSchema, input, { workspaceId });

export const moveDeal = (workspaceId: number, dealId: number, stageId: number, position: number) =>
  requestJson<DealDto>('POST', `/workspace/deals/${dealId}/move`, MoveDealSchema, { stageId, position }, { workspaceId });

export const deleteDeal = (workspaceId: number, dealId: number) =>
  request<Ok>('DELETE', `/workspace/deals/${dealId}`, undefined, { workspaceId });

export const listDealComments = (workspaceId: number, dealId: number) =>
  request<{ items: DealCommentDto[] }>('GET', `/workspace/deals/${dealId}/comments`, undefined, { workspaceId }).then((r) => r.items);

export const createDealComment = (workspaceId: number, dealId: number, content: string) =>
  requestJson<DealCommentDto>('POST', `/workspace/deals/${dealId}/comments`, CreateCommentSchema, { content }, { workspaceId });

export const updateDealComment = (workspaceId: number, dealId: number, commentId: number, content: string) =>
  requestJson<DealCommentDto>('PATCH', `/workspace/deals/${dealId}/comments/${commentId}`, UpdateCommentSchema, { content }, { workspaceId });

export const deleteDealComment = (workspaceId: number, dealId: number, commentId: number) =>
  request<Ok>('DELETE', `/workspace/deals/${dealId}/comments/${commentId}`, undefined, { workspaceId });
