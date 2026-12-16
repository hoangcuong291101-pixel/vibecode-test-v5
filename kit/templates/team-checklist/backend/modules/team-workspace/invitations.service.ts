import { parseOptionalId } from '../../core/pure/common';
// LAYER 3 · services: invitations by username (no invite codes).
import { BusinessError } from '../../core/errors';
import * as invitationsRepository from './invitations.repo';
import { avatarUrl, findUserByUsername } from '../auth/index';
import * as workspacesRepository from './workspace.repo';
import type { Invitation } from './invitations.repo';
import type { Access } from './workspace.middleware';
import { getDefaultWorkspaceRole } from '../../core/helpers/workspace-roles';
import { parseId } from '../../core/helpers/validation';
import type { InviteInput, RespondInput } from './invitations.schema';
import * as signupRepository from './signup-invitations.repo';
import type { SignupInvitation } from './signup-invitations.repo';
import { canUseSignupInvitation, makeSignupToken } from './signup-invitations.service';
import { emitNotifications } from '../../core/hooks';
import { assertRoomForMember, requirePermission } from './workspace.service';

const NOT_FOUND = 'Không tìm thấy lời mời này.';

async function loadInvitation(db: D1Database, id: number): Promise<Invitation> {
  const invitation = await invitationsRepository.findInvitation(db, id);
  if (!invitation) throw new BusinessError(404, NOT_FOUND);
  return invitation;
}

export async function listIncoming(db: D1Database, userId: number): Promise<{ items: Invitation[] }> {
  return { items: await invitationsRepository.listPendingForInvitee(db, userId) };
}

async function signupRow(db: D1Database, invite: SignupInvitation) {
  return {
    id: -invite.id,
    username: invite.username,
    createdAt: invite.createdAt,
    status: 'pending' as const,
    signupToken: canUseSignupInvitation(invite) ? await makeSignupToken(db, invite) : null,
  };
}

export async function listForWorkspace(access: Access) {
  requirePermission(access, 'invite.manage');
  const [known, signup] = await Promise.all([
    invitationsRepository.listPendingForWorkspace(access.db, access.workspaceId),
    signupRepository.listSignupInvitations(access.db, access.workspaceId),
  ]);
  return { items: [...known, ...await Promise.all(signup.map(invite => signupRow(access.db, invite)))]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id) };
}

export async function lookup(access: Access, parse: () => { username: string }) {
  requirePermission(access, 'invite.manage');
  const { username } = parse();
  if (!(await signupRepository.allowLookup(access.db, access.userId, Math.floor(Date.now() / 60000)))) {
    throw new BusinessError(429, 'Bạn tra cứu quá nhanh. Hãy thử lại sau.');
  }
  const user = await findUserByUsername(access.db, username);
  return {
    username,
    user: user ? { id: user.id, username, displayName: user.displayName, avatarUrl: avatarUrl(user.id, user.avatarFileId) } : null,
  };
}

export async function inviteBatch(access: Access, usernames: string[]) {
  requirePermission(access, 'invite.manage');
  const pending = await signupRepository.listSignupInvitations(access.db, access.workspaceId);
  const entries = await Promise.all(usernames.map(async username => {
    const user = await findUserByUsername(access.db, username);
    if (user && await workspacesRepository.findMembership(access.db, access.workspaceId, user.id) !== null) {
      throw new BusinessError(409, 'Tài khoản này đã ở trong nhóm.', username);
    }
    if (pending.some(invite => invite.username === username) || (user && await invitationsRepository.hasPendingInvitation(access.db, access.workspaceId, user.id))) {
      throw new BusinessError(409, 'Tài khoản này đã có lời mời đang chờ.', username);
    }
    return { username, userId: user?.id ?? null, nonce: crypto.randomUUID() };
  }));
  const now = Date.now();
  try {
    await invitationsRepository.insertBatch(access.db, {
      workspaceId: access.workspaceId, invitedBy: access.userId,
      now: new Date(now).toISOString(), expiresAt: new Date(now + 7 * 86400000).toISOString(),
    }, entries);
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
      throw new BusinessError(409, 'Tài khoản này đã có lời mời đang chờ.');
    }
    throw error;
  }
  const result = await listForWorkspace(access);
  return { items: result.items.filter(invite => usernames.includes('invitee' in invite ? invite.invitee.username : invite.username)) };
}

export async function invite(access: Access, parse: () => InviteInput): Promise<Invitation> {
  requirePermission(access, 'invite.manage');
  const { username } = parse();
  const user = await findUserByUsername(access.db, username);
  if (!user) throw new BusinessError(400, 'Không tìm thấy tài khoản này.');
  const role = await workspacesRepository.findMembership(access.db, access.workspaceId, user.id);
  if (role !== null) throw new BusinessError(400, 'Tài khoản này đã ở trong nhóm.');
  if (await invitationsRepository.hasPendingInvitation(access.db, access.workspaceId, user.id)) {
    throw new BusinessError(400, 'Tài khoản này đã có lời mời đang chờ.');
  }
  const id = await invitationsRepository.insertInvitation(access.db, {
    workspaceId: access.workspaceId,
    invitedBy: access.userId,
    inviteeId: user.id,
    now: new Date().toISOString(),
  });
  await emitNotifications(access.db, [
    { recipientId: user.id, actorId: access.userId, type: 'invited', workspaceId: access.workspaceId, invitationId: id },
  ]);
  return loadInvitation(access.db, id);
}

export async function revoke(access: Access, rawId: string): Promise<void> {
  requirePermission(access, 'invite.manage');
  const signupId = rawId.startsWith('-') ? parseOptionalId(rawId.slice(1)) : undefined;
  if (signupId !== undefined) {
    if (!(await signupRepository.revokeSignupInvitation(access.db, access.workspaceId, signupId))) throw new BusinessError(404, NOT_FOUND);
    return;
  }
  const invitation = await loadInvitation(access.db, parseId(rawId, NOT_FOUND));
  const changed =
    invitation.workspace.id === access.workspaceId &&
    (await invitationsRepository.setInvitationStatus(access.db, invitation.id, 'revoked', new Date().toISOString()));
  if (!changed) throw new BusinessError(404, NOT_FOUND);
}

// Only the invited person answers. Accepting joins the workspace as a plain member.
export async function respond(db: D1Database, userId: number, rawId: string, parse: () => RespondInput): Promise<Invitation> {
  const invitation = await loadInvitation(db, parseId(rawId, NOT_FOUND));
  if (invitation.invitee.id !== userId) throw new BusinessError(404, NOT_FOUND);
  const { action } = parse();
  if (invitation.status !== 'pending') throw new BusinessError(400, 'Lời mời này không còn hiệu lực.');
  const now = new Date().toISOString();
  if (action === 'accept') await assertRoomForMember(db, invitation.workspace.id, userId);
  const changed = await invitationsRepository.setInvitationStatus(db, invitation.id, action === 'accept' ? 'accepted' : 'declined', now);
  if (!changed) throw new BusinessError(400, 'Lời mời này không còn hiệu lực.');
  if (action === 'accept') await workspacesRepository.addMember(db, invitation.workspace.id, userId, getDefaultWorkspaceRole(), now);
  await emitNotifications(db, [
    {
      recipientId: invitation.invitedBy.id,
      actorId: userId,
      type: action === 'accept' ? 'invite_accepted' : 'invite_declined',
      workspaceId: invitation.workspace.id,
      invitationId: invitation.id,
    },
  ]);
  return loadInvitation(db, invitation.id);
}
