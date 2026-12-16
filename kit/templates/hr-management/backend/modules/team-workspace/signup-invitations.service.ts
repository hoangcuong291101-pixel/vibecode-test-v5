import { usernameShape } from '../../core/pure/auth-fields';
import { BusinessError } from '../../core/errors';
import { findByNonce, getSigningKey } from './signup-invitations.repo';
import type { SignupInvitation } from './signup-invitations.repo';

const INVALID_LINK = 'Liên kết mời không còn hiệu lực.';
const encoder = new TextEncoder();

async function signingKey(db: D1Database) {
  return crypto.subtle.importKey('raw', encoder.encode(await getSigningKey(db)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

function payload(invite: SignupInvitation) {
  return encoder.encode(JSON.stringify([invite.nonce, invite.workspaceId, invite.username, invite.expiresAt]));
}

export async function makeSignupToken(db: D1Database, invite: SignupInvitation): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', await signingKey(db), payload(invite)));
  const signature = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${invite.nonce}.${signature}`;
}

export function canUseSignupInvitation(invite: SignupInvitation): boolean {
  return !invite.hasAccount && invite.expiresAt > new Date().toISOString() && usernameShape.safeParse(invite.username).success;
}

export async function resolveSignupInvite(db: D1Database, token: string): Promise<SignupInvitation> {
  const [nonce, signature] = token.split('.');
  const invite = await findByNonce(db, nonce);
  if (!invite || !canUseSignupInvitation(invite)) throw new BusinessError(404, INVALID_LINK);
  const bytes = Uint8Array.from(signature.match(/../g) ?? [], hex => Number.parseInt(hex, 16));
  if (!(await crypto.subtle.verify('HMAC', await signingKey(db), bytes, payload(invite)))) throw new BusinessError(404, INVALID_LINK);
  return invite;
}
