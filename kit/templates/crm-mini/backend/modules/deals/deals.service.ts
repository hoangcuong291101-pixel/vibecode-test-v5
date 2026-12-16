import { BusinessError } from '../../core/errors';
import type { Role } from '../../core/helpers/workspace-roles';
import {
  MAX_OPEN_STAGES,
  type CreateCommentInput,
  type CreateDealInput,
  type CreateStageInput,
  type MoveDealInput,
  type ReorderStagesInput,
  type UpdateCommentInput,
  type UpdateDealInput,
  type UpdateStageInput,
} from './deals.schema';
import * as repo from './deals.repo';

type Actor = { workspaceId: number; userId: number; role: Role };
const isManagerOrOwner = (role: Role): boolean => role === 'owner' || role === 'manager';

export async function listStages(db: D1Database, actor: Actor) {
  return repo.ensureDefaultStages(db, actor.workspaceId);
}

export async function createStage(db: D1Database, actor: Actor, input: CreateStageInput) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được thêm giai đoạn.');
  }
  const stages = await repo.ensureDefaultStages(db, actor.workspaceId);
  const openCount = stages.filter((s) => s.kind === 'open').length;
  if (openCount >= MAX_OPEN_STAGES) {
    throw new BusinessError(400, `Chỉ được có tối đa ${MAX_OPEN_STAGES} giai đoạn mở.`);
  }
  return repo.createOpenStage(db, actor.workspaceId, input.name.trim());
}

export async function updateStage(db: D1Database, actor: Actor, stageId: number, input: UpdateStageInput) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được sửa giai đoạn.');
  }
  const stage = await repo.getStageById(db, actor.workspaceId, stageId);
  if (!stage) throw new BusinessError(404, 'Không tìm thấy giai đoạn này.');
  return repo.renameStage(db, actor.workspaceId, stageId, input.name.trim());
}

export async function deleteStage(db: D1Database, actor: Actor, stageId: number) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được xoá giai đoạn.');
  }
  const stage = await repo.getStageById(db, actor.workspaceId, stageId);
  if (!stage) throw new BusinessError(404, 'Không tìm thấy giai đoạn này.');
  if (stage.kind !== 'open') {
    throw new BusinessError(400, 'Không thể xoá giai đoạn Thắng hoặc Thua.');
  }
  const dealCount = await repo.countDealsInStage(db, actor.workspaceId, stageId);
  if (dealCount > 0) {
    throw new BusinessError(409, 'Không thể xoá giai đoạn đang có cơ hội. Hãy chuyển cơ hội sang giai đoạn khác trước.');
  }
  await repo.deleteStage(db, actor.workspaceId, stageId);
}

export async function reorderStages(db: D1Database, actor: Actor, input: ReorderStagesInput) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được sắp xếp giai đoạn.');
  }
  const stages = await repo.ensureDefaultStages(db, actor.workspaceId);
  const openIds = new Set(stages.filter((s) => s.kind === 'open').map((s) => s.id));
  if (input.stageIds.length !== openIds.size || input.stageIds.some((id) => !openIds.has(id))) {
    throw new BusinessError(400, 'Danh sách giai đoạn mở không khớp.');
  }
  return repo.reorderOpenStages(db, actor.workspaceId, input.stageIds);
}

export async function getBoard(db: D1Database, actor: Actor, filters: { q?: string; ownerId?: number }) {
  return repo.listBoard(db, actor.workspaceId, filters);
}

export async function listByContact(db: D1Database, actor: Actor, contactId: number) {
  return repo.listDealsByContact(db, actor.workspaceId, contactId);
}

export async function getDeal(db: D1Database, actor: Actor, dealId: number) {
  const deal = await repo.getDealById(db, actor.workspaceId, dealId);
  if (!deal) throw new BusinessError(404, 'Không tìm thấy cơ hội này.');
  return deal;
}

export async function createDeal(db: D1Database, actor: Actor, input: CreateDealInput) {
  const contact = await repo.getContactInfo(db, actor.workspaceId, input.contactId);
  if (!contact) throw new BusinessError(400, 'Không tìm thấy khách hàng trong nhóm.');

  const ownerId = input.ownerId ?? actor.userId;
  if (ownerId !== actor.userId && !isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được giao cơ hội cho người khác.');
  }
  if (!(await repo.isWorkspaceMember(db, actor.workspaceId, ownerId))) {
    throw new BusinessError(400, 'Người phụ trách không phải thành viên nhóm.');
  }

  const stages = await repo.ensureDefaultStages(db, actor.workspaceId);
  const stage = input.stageId ? stages.find((s) => s.id === input.stageId) : stages[0];
  if (!stage) throw new BusinessError(400, 'Không tìm thấy giai đoạn trong nhóm.');

  return repo.createDeal(db, actor.workspaceId, actor.userId, {
    contactId: contact.id,
    contactName: contact.name,
    stageId: stage.id,
    stageKind: stage.kind,
    title: input.title.trim(),
    value: input.value ?? 0,
    expectedCloseDate: (input.expectedCloseDate ?? '').trim(),
    note: (input.note ?? '').trim(),
    ownerId,
  });
}

export async function updateDeal(db: D1Database, actor: Actor, dealId: number, input: UpdateDealInput) {
  const current = await getDeal(db, actor, dealId);
  if (!isManagerOrOwner(actor.role)) {
    if (current.ownerId !== actor.userId) {
      throw new BusinessError(403, 'Bạn chỉ được sửa cơ hội do mình phụ trách.');
    }
    if (input.ownerId !== undefined && input.ownerId !== current.ownerId) {
      throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được đổi người phụ trách.');
    }
  }
  if (input.ownerId !== undefined && !(await repo.isWorkspaceMember(db, actor.workspaceId, input.ownerId))) {
    throw new BusinessError(400, 'Người phụ trách không phải thành viên nhóm.');
  }
  let contactName = current.contactName;
  if (input.contactId !== undefined && input.contactId !== current.contactId) {
    const contact = await repo.getContactInfo(db, actor.workspaceId, input.contactId);
    if (!contact) throw new BusinessError(400, 'Không tìm thấy khách hàng trong nhóm.');
    contactName = contact.name;
  }
  return repo.updateDeal(db, actor.workspaceId, dealId, current, contactName, input);
}

export async function moveDeal(db: D1Database, actor: Actor, dealId: number, input: MoveDealInput) {
  const current = await getDeal(db, actor, dealId);
  if (!isManagerOrOwner(actor.role) && current.ownerId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được di chuyển cơ hội do mình phụ trách.');
  }
  const targetStage = await repo.getStageById(db, actor.workspaceId, input.stageId);
  if (!targetStage) throw new BusinessError(400, 'Không tìm thấy giai đoạn đích.');
  return repo.moveDeal(db, actor.workspaceId, current, targetStage, input.position);
}

export async function deleteDeal(db: D1Database, actor: Actor, dealId: number) {
  const current = await getDeal(db, actor, dealId);
  if (!isManagerOrOwner(actor.role) && current.ownerId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được xoá cơ hội do mình phụ trách.');
  }
  await repo.deleteDeal(db, actor.workspaceId, dealId);
}

export async function listComments(db: D1Database, actor: Actor, dealId: number) {
  await getDeal(db, actor, dealId);
  return repo.listDealComments(db, actor.workspaceId, dealId);
}

export async function createComment(db: D1Database, actor: Actor, dealId: number, input: CreateCommentInput) {
  await getDeal(db, actor, dealId);
  return repo.createDealComment(db, actor.workspaceId, dealId, actor.userId, input.content.trim());
}

export async function updateComment(db: D1Database, actor: Actor, dealId: number, commentId: number, input: UpdateCommentInput) {
  const current = await repo.getDealCommentById(db, actor.workspaceId, dealId, commentId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy bình luận này.');
  if (!isManagerOrOwner(actor.role) && current.authorId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được sửa bình luận của mình.');
  }
  return repo.updateDealComment(db, actor.workspaceId, dealId, commentId, input.content.trim());
}

export async function deleteComment(db: D1Database, actor: Actor, dealId: number, commentId: number) {
  const current = await repo.getDealCommentById(db, actor.workspaceId, dealId, commentId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy bình luận này.');
  if (!isManagerOrOwner(actor.role) && current.authorId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được xoá bình luận của mình.');
  }
  await repo.deleteDealComment(db, actor.workspaceId, dealId, commentId);
}
