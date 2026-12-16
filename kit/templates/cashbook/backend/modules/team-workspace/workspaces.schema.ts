import { z } from 'zod';
import { displayName, newPassword, newUsername } from '../../core/pure/auth-fields';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { COLORS } from '../../core/pure/utils/colors';
import { hasUpdate, positiveIdSchema, requiredText, UPDATE_EMPTY } from '../../core/pure/common';

const name = requiredText(60, 'Tên nhóm không được để trống.', 'Tên nhóm tối đa 60 ký tự.');
const color = z.enum(COLORS, { error: 'Màu nhóm không hợp lệ.' });
export const CONFIRMATION_MISMATCH = 'Tên nhóm nhập lại không khớp.';

export const createWorkspaceSchema = z.object({ name, color: color.default('blue') }, { error: INVALID_DATA });
export const updateWorkspaceSchema = z.object({ name: name.optional(), color: color.optional() }, { error: INVALID_DATA }).refine(hasUpdate, UPDATE_EMPTY);
export const deleteWorkspaceSchema = z.object({
  confirmName: z.string({ error: CONFIRMATION_MISMATCH }).min(1, CONFIRMATION_MISMATCH),
}, { error: INVALID_DATA });
export function deleteWorkspaceSchemaFor(expectedName: string) {
  return deleteWorkspaceSchema.extend({
    confirmName: z.literal(expectedName, { error: CONFIRMATION_MISMATCH }),
  });
}

export const changeRoleInputSchema = z.object({
  role: z.string({ error: 'Vai trò không hợp lệ.' }).min(1, 'Vai trò không hợp lệ.'),
}, { error: INVALID_DATA });

export const changeMemberRoleSchema = z.object({
  role: z.enum(['manager', 'member'], { error: 'Vai trò không hợp lệ.' }),
}, { error: INVALID_DATA });

export const createMemberAccountSchema = z.object({
  username: newUsername,
  displayName,
  password: newPassword(),
  role: z.string({ error: 'Vai trò không hợp lệ.' }).min(1, 'Vai trò không hợp lệ.'),
}, { error: INVALID_DATA });

export const memberPasswordSchema = z.object({ password: newPassword() }, { error: INVALID_DATA });

export const memberAccountStatusSchema = z.object({
  disabled: z.boolean({ error: INVALID_DATA }),
}, { error: INVALID_DATA });

export const transferOwnershipSchema = z.object({
  userId: positiveIdSchema(),
}, { error: INVALID_DATA });
export type TransferOwnershipInput = z.output<typeof transferOwnershipSchema>;

export type CreateMemberAccountInput = z.output<typeof createMemberAccountSchema>;
export type MemberPasswordInput = z.output<typeof memberPasswordSchema>;
export type MemberAccountStatusInput = z.output<typeof memberAccountStatusSchema>;
export type CreateWorkspaceInput = z.output<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.output<typeof updateWorkspaceSchema>;
export type DeleteWorkspaceInput = z.output<typeof deleteWorkspaceSchema>;
export type ChangeMemberRoleInput = z.output<typeof changeMemberRoleSchema>;
