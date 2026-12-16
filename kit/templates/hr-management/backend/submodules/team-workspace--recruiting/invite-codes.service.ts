import { BusinessError } from '../../core/errors';
import { FORBIDDEN, parseId } from '../../core/helpers/validation';
import { can } from '../../core/helpers/workspace-roles';
import { findMembership, requirePermission, type Access } from '../../modules/team-workspace/index';
import type { CreateInviteCodeInput } from '../../modules/recruiting/index';

const INVITE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_WORKSPACES = 20;
const MAX_MEMBERS = 50;

function generateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  let code = '';
  for (let i = 0; i < 8; i++) {
    if (i === 4) code += '-';
    code += INVITE_CHARS[bytes[i] % INVITE_CHARS.length];
  }
  return code;
}

async function assertRoomForMember(db: D1Database, workspaceId: number, userId: number): Promise<void> {
  const wsCount = await db
    .prepare('SELECT COUNT(*) AS count FROM workspace_members WHERE user_id = ?')
    .bind(userId)
    .first<{ count: number }>();
  if ((wsCount?.count ?? 0) >= MAX_WORKSPACES) {
    throw new BusinessError(400, 'Bạn đã ở trong tối đa 20 doanh nghiệp.');
  }
  const memberCount = await db
    .prepare('SELECT COUNT(*) AS count FROM workspace_members WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ count: number }>();
  if ((memberCount?.count ?? 0) >= MAX_MEMBERS) {
    throw new BusinessError(400, 'Doanh nghiệp đã đạt tối đa 50 thành viên.');
  }
}

export async function listInviteCodes(access: Access) {
  requirePermission(access, 'member.manage');
  const { results } = await access.db
    .prepare(
      `SELECT c.id, c.code, c.role, c.expires_at AS expiresAt, c.created_at AS createdAt, u.display_name AS createdByName
       FROM workspace_invite_codes c
       JOIN users u ON u.id = c.created_by
       WHERE c.workspace_id = ? AND c.used_at IS NULL AND c.expires_at > ?
       ORDER BY c.id DESC`,
    )
    .bind(access.workspaceId, new Date().toISOString())
    .all<{ id: number; code: string; role: string; expiresAt: string; createdAt: string; createdByName: string }>();
  return { items: results };
}

export async function createInviteCode(access: Access, parse: () => CreateInviteCodeInput) {
  requirePermission(access, 'member.manage');
  const { role } = parse();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const code = generateCode();
  const createdAt = now.toISOString();
  const res = await access.db
    .prepare('INSERT INTO workspace_invite_codes (workspace_id, code, role, created_by, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(access.workspaceId, code, role, access.userId, expiresAt, createdAt)
    .run();
  return { id: res.meta.last_row_id, code, role, expiresAt, createdAt };
}

export async function deleteInviteCode(access: Access, rawId: string) {
  requirePermission(access, 'member.manage');
  const id = parseId(rawId, 'Không tìm thấy mã mời này.');
  const res = await access.db
    .prepare('DELETE FROM workspace_invite_codes WHERE workspace_id = ? AND id = ? AND used_at IS NULL')
    .bind(access.workspaceId, id)
    .run();
  if (res.meta.changes === 0) {
    throw new BusinessError(404, 'Không tìm thấy mã mời này.');
  }
}

export async function inspectInviteCode(db: D1Database, code: string) {
  const invite = await db
    .prepare(
      `SELECT c.id, c.workspace_id AS workspaceId, w.name AS workspaceName, c.role, c.used_at AS usedAt, c.expires_at AS expiresAt
       FROM workspace_invite_codes c
       JOIN workspaces w ON w.id = c.workspace_id
       WHERE c.code = ?`,
    )
    .bind(code.trim())
    .first<{ id: number; workspaceId: number; workspaceName: string; role: string; usedAt: string | null; expiresAt: string }>();
  if (!invite || invite.usedAt !== null || invite.expiresAt <= new Date().toISOString()) {
    throw new BusinessError(404, 'Mã mời không tồn tại hoặc đã hết hạn.');
  }
  return {
    workspaceId: invite.workspaceId,
    workspaceName: invite.workspaceName,
    role: invite.role,
    expiresAt: invite.expiresAt,
  };
}

export async function joinByInviteCode(db: D1Database, userId: number, code: string) {
  const invite = await db
    .prepare(
      `SELECT c.id, c.workspace_id AS workspaceId, c.role, c.used_at AS usedAt, c.expires_at AS expiresAt
       FROM workspace_invite_codes c
       WHERE c.code = ?`,
    )
    .bind(code.trim())
    .first<{ id: number; workspaceId: number; role: string; usedAt: string | null; expiresAt: string }>();
  const now = new Date().toISOString();
  if (!invite || invite.usedAt !== null || invite.expiresAt <= now) {
    throw new BusinessError(404, 'Mã mời không tồn tại hoặc đã hết hạn.');
  }
  const existing = await findMembership(db, invite.workspaceId, userId);
  if (existing) {
    return { workspaceId: invite.workspaceId, role: existing, alreadyMember: true };
  }
  await assertRoomForMember(db, invite.workspaceId, userId);
  const [upd] = await db.batch([
    db.prepare('UPDATE workspace_invite_codes SET used_by = ?, used_at = ? WHERE id = ? AND used_at IS NULL').bind(userId, now, invite.id),
    db.prepare('INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)').bind(invite.workspaceId, userId, invite.role, now),
  ]);
  if (upd.meta.changes === 0) {
    throw new BusinessError(409, 'Mã mời đã được sử dụng.');
  }
  return { workspaceId: invite.workspaceId, role: invite.role, alreadyMember: false };
}

export async function changeMemberRoleHr(access: Access, rawUserId: string, role: string) {
  if (!can(access.role, 'member.manage')) throw new BusinessError(403, FORBIDDEN);
  const userId = parseId(rawUserId, 'Không tìm thấy thành viên này.');
  const target = await access.db
    .prepare(
      `SELECT m.user_id AS userId, u.username, u.display_name AS displayName, u.avatar_file_id AS avatarFileId, m.role, m.joined_at AS joinedAt
       FROM workspace_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.workspace_id = ? AND m.user_id = ?`,
    )
    .bind(access.workspaceId, userId)
    .first<{ userId: number; username: string; displayName: string; avatarFileId: number | null; role: string; joinedAt: string }>();
  if (!target) throw new BusinessError(404, 'Không tìm thấy thành viên này.');
  if (target.role === 'owner') throw new BusinessError(400, 'Vai trò không hợp lệ.');
  await access.db
    .prepare("UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ? AND role != 'owner'")
    .bind(role, access.workspaceId, userId)
    .run();
  return {
    userId: target.userId,
    username: target.username,
    displayName: target.displayName,
    avatarUrl: target.avatarFileId ? `/api/files/${target.avatarFileId}` : null,
    role,
    joinedAt: target.joinedAt,
    isSelf: target.userId === access.userId,
  };
}
