// LAYER 3 · services: workspaces, members and leaving.
import { BusinessError } from '../../core/errors';
import * as workspacesRepository from './workspace.repo';
import {
  emitWorkspaceDeleted,
  emitWorkspaceMemberRemoved,
  getMemberStatsEnricher,
  getWorkspaceStatsEnricher,
} from '../../core/hooks';
import type { Member, Workspace } from './workspace.repo';
import type { Access } from './workspace.middleware';
import { can, getAssignableRoles, getFormerOwnerRole } from '../../core/helpers/workspace-roles';
import type { Permission } from '../../core/helpers/workspace-roles';
import { FORBIDDEN, parseId } from '../../core/helpers/validation';
import { parseInput } from '../../core/helpers/input';
import { createAccount, setAccountDisabled, setAccountPassword } from '../auth/index';
import { deleteWorkspaceSchemaFor } from './workspaces.schema';
import type { ChangeMemberRoleInput, CreateWorkspaceInput, DeleteWorkspaceInput, UpdateWorkspaceInput } from './workspaces.schema';
import type { TransferOwnershipInput, CreateMemberAccountInput, MemberAccountStatusInput, MemberPasswordInput } from './workspaces.schema';

const MAX_WORKSPACES = 20;
const MAX_MEMBERS = 50;
const NOT_A_MEMBER = 'Không tìm thấy thành viên này.';
const OWNER_CANNOT_LEAVE = 'Hãy chuyển quyền chủ nhóm trước khi rời nhóm.';

export function requirePermission(access: Access, permission: Permission): void {
  if (!can(access.role, permission)) throw new BusinessError(403, FORBIDDEN);
}

function requireOwner(access: Access): void {
  if (access.role !== 'owner') throw new BusinessError(403, FORBIDDEN);
}

export async function listWorkspaces(db: D1Database, userId: number, scope: string | undefined): Promise<{ items: Workspace[] }> {
  const items = await workspacesRepository.listWorkspaces(db, userId, scope === 'managed');
  const enrich = getWorkspaceStatsEnricher();
  if (!enrich || items.length === 0) return { items };
  const stats = await enrich(db, userId, items.map((w) => w.id));
  return {
    items: items.map((w) => {
      const s = stats.get(w.id);
      return s ? { ...w, ...s } : w;
    }),
  };
}

export async function createWorkspace(db: D1Database, userId: number, { name, color }: CreateWorkspaceInput): Promise<Workspace> {
  if ((await workspacesRepository.countUserWorkspaces(db, userId)) >= MAX_WORKSPACES) {
    throw new BusinessError(400, 'Bạn đã ở trong tối đa 20 nhóm.');
  }
  const id = await workspacesRepository.insertWorkspace(db, userId, { name, color, now: new Date().toISOString() });
  return loadWorkspace(db, id, userId);
}

async function loadWorkspace(db: D1Database, workspaceId: number, userId: number): Promise<Workspace> {
  const workspace = await workspacesRepository.findWorkspace(db, workspaceId, userId);
  if (!workspace) throw new BusinessError(404, 'Không tìm thấy nhóm này.');
  const enrich = getWorkspaceStatsEnricher();
  if (!enrich) return workspace;
  const stats = (await enrich(db, userId, [workspace.id])).get(workspace.id);
  return stats ? { ...workspace, ...stats } : workspace;
}

export const getWorkspace = (access: Access): Promise<Workspace> => loadWorkspace(access.db, access.workspaceId, access.userId);

export async function updateWorkspace(access: Access, parse: () => UpdateWorkspaceInput): Promise<Workspace> {
  requirePermission(access, 'workspace.edit');
  const current = await getWorkspace(access);
  const input = parse();
  const name = input.name ?? current.name;
  const color = input.color ?? current.color;
  const saved = await workspacesRepository.updateWorkspace(access.db, access.workspaceId, access.userId, { name, color, now: new Date().toISOString() });
  if (!saved) throw new BusinessError(403, FORBIDDEN);
  return getWorkspace(access);
}

export async function deleteWorkspace(access: Access, parse: () => DeleteWorkspaceInput): Promise<void> {
  requireOwner(access);
  const current = await getWorkspace(access);
  parseInput(deleteWorkspaceSchemaFor(current.name), parse());
  await emitWorkspaceDeleted(access.db, access.files, access.workspaceId);
  if (!(await workspacesRepository.deleteWorkspace(access.db, access.workspaceId, access.userId))) throw new BusinessError(403, FORBIDDEN);
}

export async function listMembers(access: Access): Promise<{ items: Member[] }> {
  const items = await workspacesRepository.listMembers(access.db, access.workspaceId, access.userId);
  const enrich = getMemberStatsEnricher();
  if (!enrich || items.length === 0) return { items };
  const stats = await enrich(access.db, access.workspaceId, items.map((m) => m.userId));
  return {
    items: items.map((m) => {
      const s = stats.get(m.userId);
      return s ? { ...m, ...s } : m;
    }),
  };
}

async function loadMember(access: Access, rawUserId: string): Promise<Member> {
  const userId = parseId(rawUserId, NOT_A_MEMBER);
  const member = await workspacesRepository.findMember(access.db, access.workspaceId, userId, access.userId);
  if (!member) throw new BusinessError(404, NOT_A_MEMBER);
  return member;
}

export async function changeMemberRole(access: Access, rawUserId: string, parse: () => ChangeMemberRoleInput): Promise<Member> {
  requirePermission(access, 'member.manage');
  const { role } = parse();
  if (!getAssignableRoles().includes(role)) throw new BusinessError(400, 'Vai trò không hợp lệ.');
  const member = await loadMember(access, rawUserId);
  if (member.role === 'owner') throw new BusinessError(400, 'Vai trò không hợp lệ.');
  if (!(await workspacesRepository.setMemberRole(access.db, access.workspaceId, access.userId, member.userId, role))) throw new BusinessError(403, FORBIDDEN);
  return { ...member, role };
}

export async function transferOwnership(access: Access, parse: () => TransferOwnershipInput): Promise<void> {
  requireOwner(access);
  const { userId } = parse();
  if (userId === access.userId) throw new BusinessError(400, 'Hãy chọn một thành viên khác.');
  const member = await workspacesRepository.findMembership(access.db, access.workspaceId, userId);
  if (!member) throw new BusinessError(404, 'Không tìm thấy thành viên.');
  const transferred = await workspacesRepository.transferOwnership(access.db, access.workspaceId, access.userId, userId, getFormerOwnerRole());
  if (!transferred) throw new BusinessError(409, 'Quyền chủ nhóm đã thay đổi. Hãy tải lại trang.');
}

// Removing someone needs member.manage; removing yourself is leaving, open to every role except the owner.
export async function removeMember(access: Access, rawUserId: string): Promise<void> {
  const member = await loadMember(access, rawUserId);
  if (member.userId !== access.userId) requirePermission(access, 'member.manage');
  if (member.role === 'owner') throw new BusinessError(400, OWNER_CANNOT_LEAVE);
  const now = new Date().toISOString();
  const removed = await workspacesRepository.removeMember(access.db, access.workspaceId, access.userId, member.userId);
  if (!removed) throw new BusinessError(409, 'Vai trò thành viên đã thay đổi. Hãy tải lại trang.');
  await emitWorkspaceMemberRemoved(access.db, access.workspaceId, member.userId, now);
}

export async function assertRoomForMember(db: D1Database, workspaceId: number, userId: number): Promise<void> {
  if ((await workspacesRepository.countUserWorkspaces(db, userId)) >= MAX_WORKSPACES) {
    throw new BusinessError(400, 'Bạn đã ở trong tối đa 20 nhóm.');
  }
  if ((await workspacesRepository.countMembers(db, workspaceId)) >= MAX_MEMBERS) {
    throw new BusinessError(400, 'Nhóm đã đủ 50 thành viên.');
  }
}

// Creates an account for a new person and puts it in the workspace. Needs invite.manage.
export async function createMemberAccount(access: Access, parse: () => CreateMemberAccountInput): Promise<Member> {
  requirePermission(access, 'invite.manage');
  const { username, displayName, password, role } = parse();
  if (!getAssignableRoles().includes(role)) throw new BusinessError(400, 'Vai trò không hợp lệ.');
  if ((await workspacesRepository.countMembers(access.db, access.workspaceId)) >= MAX_MEMBERS) {
    throw new BusinessError(400, 'Nhóm đã đủ 50 thành viên.');
  }
  const now = new Date().toISOString();
  const newUserId = await createAccount(access.db, { username, displayName, password }, now);
  await workspacesRepository.addMember(access.db, access.workspaceId, newUserId, role, now);
  await workspacesRepository.insertManagedAccount(access.db, access.workspaceId, newUserId, access.userId, now);
  return loadMember(access, String(newUserId));
}

// Only accounts created by this workspace, and never the owner or the caller.
async function loadManagedTarget(access: Access, rawUserId: string): Promise<Member> {
  requirePermission(access, 'member.manage');
  const userId = parseId(rawUserId, NOT_A_MEMBER);
  if (!(await workspacesRepository.isManagedBy(access.db, access.workspaceId, userId))) throw new BusinessError(404, NOT_A_MEMBER);
  const member = await loadMember(access, rawUserId);
  if (member.role === 'owner' || member.userId === access.userId) throw new BusinessError(400, 'Không thể thao tác với tài khoản này.');
  return member;
}

export async function resetMemberPassword(access: Access, rawUserId: string, parse: () => MemberPasswordInput): Promise<void> {
  const member = await loadManagedTarget(access, rawUserId);
  await setAccountPassword(access.db, member.userId, parse().password);
}

export async function setMemberAccountStatus(access: Access, rawUserId: string, parse: () => MemberAccountStatusInput): Promise<Member> {
  const member = await loadManagedTarget(access, rawUserId);
  const { disabled } = parse();
  await setAccountDisabled(access.db, member.userId, disabled);
  return { ...member, disabled };
}
