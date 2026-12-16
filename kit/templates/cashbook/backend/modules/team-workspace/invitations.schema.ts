import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { newUsername, USERNAME_EMPTY } from '../../core/pure/auth-fields';

const inviteUsername = z.string({ error: USERNAME_EMPTY }).trim()
  .transform((name) => name.replace(/^@/, '')).pipe(newUsername);
export const inviteSchema = z.object({ username: inviteUsername }, { error: INVALID_DATA });
export const inviteLookupSchema = inviteSchema;
export const batchInviteSchema = z.object({
  usernames: z.array(inviteUsername, { error: INVALID_DATA })
    .min(1, 'Hãy thêm ít nhất một người.').max(20, 'Chỉ mời tối đa 20 người mỗi lần.')
    .refine(names => new Set(names).size === names.length, 'Tên đăng nhập đã có trong danh sách.'),
}, { error: INVALID_DATA });
export const inviteRequestSchema = z.unknown().transform((input, context) => {
  const schema = input !== null && typeof input === 'object' && 'usernames' in input ? batchInviteSchema : inviteSchema;
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  for (const issue of result.error.issues) context.addIssue({ code: 'custom', path: issue.path, message: issue.message });
  return z.NEVER;
});
export type InviteRequest = z.output<typeof inviteRequestSchema>;
export const respondSchema = z.object({
  action: z.enum(['accept', 'decline'], { error: INVALID_DATA }),
}, { error: INVALID_DATA });

export type InviteInput = z.output<typeof inviteSchema>;
export type RespondInput = z.output<typeof respondSchema>;
