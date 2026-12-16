import { invitePreviewSchema, signInSchema, signUpSchema } from 'backend/contract';
import { changePasswordSchema, profileSchema } from 'backend/contract';
import { setAvatarSchema } from 'backend/contract';
import { ApiError, request, requestJson } from './client';
import type { Ok, User } from './types';

export type { User };

type SignInInput = { username: string; password: string };
type SignUpInput = SignInInput & { displayName: string; inviteToken?: string };

export const signUp = (input: SignUpInput) =>
  requestJson<{ user: User }>('POST', '/auth/sign-up', signUpSchema, input).then((result) => result.user);

export const previewInvitation = (token: string) =>
  requestJson<{ username: string; workspaceName: string }>('POST', '/auth/invitation-preview', invitePreviewSchema, { token });

export const signIn = (input: SignInInput) =>
  requestJson<{ user: User }>('POST', '/auth/sign-in', signInSchema, input).then((result) => result.user);

export const signOut = () => request<{ ok: boolean }>('POST', '/auth/sign-out');

// The signed-in user, or null when there is no valid session (401).
export async function getMe(): Promise<User | null> {
  try {
    const result = await request<{ user: User }>('GET', '/auth/me');
    return result.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

// Account page. Each call returns the updated user, except the password change.
export const updateAccount = (input: { displayName?: string; username?: string }) =>
  requestJson<{ user: User }>('PATCH', '/account', profileSchema, input).then((result) => result.user);

export const changePassword = (input: { currentPassword: string; newPassword: string }) =>
  requestJson<Ok>('POST', '/account/password', changePasswordSchema, input);

// `fileId` comes from uploadImage({ purpose: 'avatar' }) (api/files.ts); the server drops the old picture.
export const setAvatar = (fileId: number) => requestJson<{ user: User }>('PUT', '/account/avatar', setAvatarSchema, { fileId }).then((result) => result.user);

export const removeAvatar = () => request<{ user: User }>('DELETE', '/account/avatar').then((result) => result.user);
