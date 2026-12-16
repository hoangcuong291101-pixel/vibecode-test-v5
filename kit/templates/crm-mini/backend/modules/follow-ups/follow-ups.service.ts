import { BusinessError } from '../../core/errors';
import type { Role } from '../../core/helpers/workspace-roles';
import type { CreateFollowUpInput, FollowUpTab, UpdateFollowUpInput } from './follow-ups.schema';
import * as repo from './follow-ups.repo';

type Actor = { workspaceId: number; userId: number; role: Role };
const isManagerOrOwner = (role: Role): boolean => role === 'owner' || role === 'manager';

export async function listFollowUps(db: D1Database, actor: Actor, tab: FollowUpTab, targetOwnerId?: number) {
  const ownerId = targetOwnerId ?? actor.userId;
  if (ownerId !== actor.userId && !isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được xem nhắc việc của người khác.');
  }
  return repo.listFollowUps(db, actor.workspaceId, ownerId, tab);
}

export async function listByContact(db: D1Database, actor: Actor, contactId: number) {
  return repo.listFollowUpsByContact(db, actor.workspaceId, contactId);
}

export async function createFollowUp(db: D1Database, actor: Actor, input: CreateFollowUpInput) {
  if (!(await repo.contactExistsInWorkspace(db, actor.workspaceId, input.contactId))) {
    throw new BusinessError(400, 'Không tìm thấy khách hàng trong nhóm.');
  }
  const ownerId = input.ownerId ?? actor.userId;
  if (ownerId !== actor.userId && !isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được giao nhắc việc cho người khác.');
  }
  if (!(await repo.isWorkspaceMember(db, actor.workspaceId, ownerId))) {
    throw new BusinessError(400, 'Người được giao không phải thành viên nhóm.');
  }
  return repo.createFollowUp(db, actor.workspaceId, actor.userId, {
    contactId: input.contactId,
    ownerId,
    title: input.title.trim(),
    dueDate: input.dueDate,
    dueTime: input.dueTime ?? '',
  });
}

export async function updateFollowUp(db: D1Database, actor: Actor, id: number, input: UpdateFollowUpInput) {
  const current = await repo.getFollowUpById(db, actor.workspaceId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy nhắc việc này.');

  if (!isManagerOrOwner(actor.role)) {
    if (current.ownerId !== actor.userId) {
      throw new BusinessError(403, 'Bạn chỉ được sửa hoặc đánh dấu nhắc việc giao cho mình.');
    }
    if (input.ownerId !== undefined && input.ownerId !== current.ownerId) {
      throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được giao nhắc việc cho người khác.');
    }
  }
  if (input.contactId !== undefined && !(await repo.contactExistsInWorkspace(db, actor.workspaceId, input.contactId))) {
    throw new BusinessError(400, 'Không tìm thấy khách hàng trong nhóm.');
  }
  if (input.ownerId !== undefined && !(await repo.isWorkspaceMember(db, actor.workspaceId, input.ownerId))) {
    throw new BusinessError(400, 'Người được giao không phải thành viên nhóm.');
  }
  return repo.updateFollowUp(db, actor.workspaceId, id, current, input);
}

export async function deleteFollowUp(db: D1Database, actor: Actor, id: number) {
  const current = await repo.getFollowUpById(db, actor.workspaceId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy nhắc việc này.');
  if (!isManagerOrOwner(actor.role) && current.ownerId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được xoá nhắc việc giao cho mình.');
  }
  await repo.deleteFollowUp(db, actor.workspaceId, id);
}
