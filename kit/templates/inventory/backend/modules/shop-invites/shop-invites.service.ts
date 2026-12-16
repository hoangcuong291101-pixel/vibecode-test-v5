import { BusinessError } from '../../core/errors';
import { getDefaultWorkspaceRole } from '../../core/helpers/workspace-roles';
import { requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import { findMembership, listWorkspaces } from '../team-workspace/index';
import type { Workspace } from '../team-workspace/index';
import { INVITE_ALPHABET, INVITE_NOT_FOUND, normalizeInviteCode } from './shop-invites.schema';
import type { InvitePreview, OpenInvite } from './shop-invites.schema';
import { addMember, countWorkspacesOf, findActiveByCode, findActiveCode, replaceCode } from './shop-invites.repo';

const MAX_WORKSPACES_PER_USER = 20;
const MAX_MEMBERS_PER_WORKSPACE = 50;

function generateInviteCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = '';
  for (const b of bytes) out += INVITE_ALPHABET[b % INVITE_ALPHABET.length];
  return out;
}

export async function getOpenInvite(db: D1Database, workspaceId: number, userId: number, role: WorkspaceRole): Promise<OpenInvite> {
  requirePermission(role, 'invite.manage');
  const existing = await findActiveCode(db, workspaceId);
  if (existing) return existing;
  return renewOpenInvite(db, workspaceId, userId, role);
}

export async function renewOpenInvite(db: D1Database, workspaceId: number, userId: number, role: WorkspaceRole): Promise<OpenInvite> {
  requirePermission(role, 'invite.manage');
  const code = generateInviteCode();
  const now = new Date().toISOString();
  await replaceCode(db, { workspaceId, userId, code, now });
  return { code, createdAt: now };
}

async function findInvite(db: D1Database, rawCode: string) {
  const code = normalizeInviteCode(rawCode);
  const invite = code ? await findActiveByCode(db, code) : null;
  if (!invite) throw new BusinessError(404, INVITE_NOT_FOUND);
  return invite;
}

export async function inspectInvite(db: D1Database, rawCode: string, userId: number): Promise<InvitePreview> {
  const invite = await findInvite(db, rawCode);
  const membership = await findMembership(db, invite.workspaceId, userId);
  return { workspaceName: invite.workspaceName, memberCount: invite.memberCount, alreadyMember: membership !== null };
}

export async function joinInvite(db: D1Database, rawCode: string, userId: number): Promise<{ workspace: Workspace }> {
  const invite = await findInvite(db, rawCode);
  const existing = await findMembership(db, invite.workspaceId, userId);
  if (existing === null) {
    if ((await countWorkspacesOf(db, userId)) >= MAX_WORKSPACES_PER_USER) {
      throw new BusinessError(400, 'Bạn đã ở trong tối đa 20 cửa hàng.');
    }
    if (invite.memberCount >= MAX_MEMBERS_PER_WORKSPACE) {
      throw new BusinessError(400, 'Cửa hàng đã đủ 50 thành viên.');
    }
    await addMember(db, {
      workspaceId: invite.workspaceId,
      userId,
      role: getDefaultWorkspaceRole(),
      now: new Date().toISOString(),
    });
  }
  const { items } = await listWorkspaces(db, userId, undefined);
  const workspace = items.find((w) => w.id === invite.workspaceId);
  if (!workspace) throw new BusinessError(404, INVITE_NOT_FOUND);
  return { workspace };
}
