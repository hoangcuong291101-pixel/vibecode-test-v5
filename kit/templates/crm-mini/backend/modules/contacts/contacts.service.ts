import { BusinessError } from '../../core/errors';
import type { Role } from '../../core/helpers/workspace-roles';
import { normalizeVietnamese } from '../../core/utils/vietnamese';
import {
  MAX_LABELS_PER_WORKSPACE,
  type ContactType,
  type CreateContactInput,
  type CreateLabelInput,
  type CreateNoteInput,
  type UpdateContactInput,
  type UpdateLabelInput,
  type UpdateNoteInput,
} from './contacts.schema';
import * as repo from './contacts.repo';

type Actor = {
  workspaceId: number;
  userId: number;
  role: Role;
};

const isManagerOrOwner = (role: Role): boolean => role === 'owner' || role === 'manager';

export async function listContacts(
  db: D1Database,
  actor: Actor,
  filters: { q?: string; type?: ContactType; labelId?: number; ownerId?: number; page: number; limit: number },
) {
  return repo.listContacts(db, actor.workspaceId, filters);
}

export async function getContact(db: D1Database, actor: Actor, contactId: number) {
  const contact = await repo.getContactById(db, actor.workspaceId, contactId);
  if (!contact) throw new BusinessError(404, 'Không tìm thấy khách hàng này.');
  return contact;
}

export async function createContact(db: D1Database, actor: Actor, input: CreateContactInput) {
  const ownerId = input.ownerId ?? actor.userId;
  if (ownerId !== actor.userId && !isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được giao khách hàng cho người khác.');
  }
  const memberOk = await repo.isWorkspaceMember(db, actor.workspaceId, ownerId);
  if (!memberOk) {
    throw new BusinessError(400, 'Người phụ trách không phải thành viên nhóm.');
  }
  return repo.createContact(db, actor.workspaceId, actor.userId, {
    type: input.type ?? 'person',
    name: input.name.trim(),
    company: (input.company ?? '').trim(),
    phone: (input.phone ?? '').trim(),
    email: (input.email ?? '').trim(),
    ownerId,
    labelIds: input.labelIds ?? [],
  });
}

export async function updateContact(db: D1Database, actor: Actor, contactId: number, input: UpdateContactInput) {
  const current = await getContact(db, actor, contactId);
  if (!isManagerOrOwner(actor.role)) {
    if (current.ownerId !== actor.userId) {
      throw new BusinessError(403, 'Bạn chỉ được sửa khách hàng do mình phụ trách.');
    }
    if (input.ownerId !== undefined && input.ownerId !== current.ownerId) {
      throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được đổi người phụ trách.');
    }
  }
  if (input.ownerId !== undefined) {
    const memberOk = await repo.isWorkspaceMember(db, actor.workspaceId, input.ownerId);
    if (!memberOk) {
      throw new BusinessError(400, 'Người phụ trách không phải thành viên nhóm.');
    }
  }
  return repo.updateContact(db, actor.workspaceId, contactId, current, input);
}

export async function deleteContact(db: D1Database, actor: Actor, contactId: number) {
  const current = await getContact(db, actor, contactId);
  if (!isManagerOrOwner(actor.role) && current.ownerId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được xoá khách hàng do mình phụ trách.');
  }
  if (await repo.hasOpenDeals(db, actor.workspaceId, contactId)) {
    throw new BusinessError(409, 'Không thể xoá khách hàng đang có cơ hội mở.');
  }
  await repo.deleteContact(db, actor.workspaceId, contactId);
}

export async function listLabels(db: D1Database, actor: Actor) {
  return repo.listLabels(db, actor.workspaceId);
}

export async function createLabel(db: D1Database, actor: Actor, input: CreateLabelInput) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được tạo nhãn.');
  }
  const count = await repo.countLabels(db, actor.workspaceId);
  if (count >= MAX_LABELS_PER_WORKSPACE) {
    throw new BusinessError(400, `Mỗi nhóm chỉ tạo tối đa ${MAX_LABELS_PER_WORKSPACE} nhãn.`);
  }
  const existing = await repo.findLabelByNormalizedName(db, actor.workspaceId, normalizeVietnamese(input.name));
  if (existing) {
    throw new BusinessError(409, 'Tên nhãn này đã tồn tại.');
  }
  return repo.createLabel(db, actor.workspaceId, input.name.trim(), input.color ?? 'teal');
}

export async function updateLabel(db: D1Database, actor: Actor, labelId: number, input: UpdateLabelInput) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được sửa nhãn.');
  }
  const current = await repo.getLabelById(db, actor.workspaceId, labelId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy nhãn này.');
  const nextName = input.name ?? current.name;
  const nextColor = input.color ?? current.color;
  const dup = await repo.findLabelByNormalizedName(db, actor.workspaceId, normalizeVietnamese(nextName), labelId);
  if (dup) {
    throw new BusinessError(409, 'Tên nhãn này đã tồn tại.');
  }
  return repo.updateLabel(db, actor.workspaceId, labelId, nextName, nextColor);
}

export async function deleteLabel(db: D1Database, actor: Actor, labelId: number) {
  if (!isManagerOrOwner(actor.role)) {
    throw new BusinessError(403, 'Chỉ quản lý hoặc chủ nhóm mới được xoá nhãn.');
  }
  const current = await repo.getLabelById(db, actor.workspaceId, labelId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy nhãn này.');
  await repo.deleteLabel(db, actor.workspaceId, labelId);
}

export async function listNotes(db: D1Database, actor: Actor, contactId: number) {
  await getContact(db, actor, contactId);
  return repo.listContactNotes(db, actor.workspaceId, contactId);
}

export async function createNote(db: D1Database, actor: Actor, contactId: number, input: CreateNoteInput) {
  await getContact(db, actor, contactId);
  const notedAt = input.notedAt ?? new Date().toISOString();
  return repo.createContactNote(db, actor.workspaceId, contactId, actor.userId, {
    type: input.type ?? 'call',
    content: input.content.trim(),
    notedAt,
  });
}

export async function updateNote(db: D1Database, actor: Actor, contactId: number, noteId: number, input: UpdateNoteInput) {
  const current = await repo.getContactNoteById(db, actor.workspaceId, contactId, noteId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy ghi chú này.');
  if (!isManagerOrOwner(actor.role) && current.authorId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được sửa ghi chú do mình viết.');
  }
  return repo.updateContactNote(db, actor.workspaceId, contactId, noteId, {
    type: input.type ?? current.type,
    content: input.content ?? current.content,
    notedAt: input.notedAt ?? current.notedAt,
  });
}

export async function deleteNote(db: D1Database, actor: Actor, contactId: number, noteId: number) {
  const current = await repo.getContactNoteById(db, actor.workspaceId, contactId, noteId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy ghi chú này.');
  if (!isManagerOrOwner(actor.role) && current.authorId !== actor.userId) {
    throw new BusinessError(403, 'Bạn chỉ được xoá ghi chú do mình viết.');
  }
  await repo.deleteContactNote(db, actor.workspaceId, contactId, noteId);
}
