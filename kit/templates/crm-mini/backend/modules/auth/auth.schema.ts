// Sign-up and sign-in input rules. This template applies the same format checks to both.
// Each check carries its Vietnamese sentence; validateJson answers with the first one that fails.
import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { displayName, newPassword, newUsername } from '../../core/pure/auth-fields';

export * from '../../core/pure/auth-fields';

export const inviteTokenSchema = z.string({ error: 'Liên kết mời không còn hiệu lực.' })
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-f]{64}$/, 'Liên kết mời không còn hiệu lực.');
export const signUpSchema = z.object({ username: newUsername, displayName, password: newPassword(), inviteToken: inviteTokenSchema.optional() }, { error: INVALID_DATA });
export const invitePreviewSchema = z.object({ token: inviteTokenSchema }, { error: INVALID_DATA });

export const signInSchema = z.object({
  username: newUsername,
  password: newPassword(),
}, { error: INVALID_DATA });

export type SignUpInput = z.output<typeof signUpSchema>;
export type SignInInput = z.output<typeof signInSchema>;
