import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';

export const hrRoleSchema = z.enum(['admin', 'recruiter', 'interviewer'], { error: 'Vai trò không hợp lệ.' });

export const hrChangeMemberRoleSchema = z.object({
  role: hrRoleSchema,
}, { error: INVALID_DATA });

export const createInviteCodeSchema = z.object({
  role: hrRoleSchema,
}, { error: INVALID_DATA });

export type HrChangeMemberRoleInput = z.output<typeof hrChangeMemberRoleSchema>;
export type CreateInviteCodeInput = z.output<typeof createInviteCodeSchema>;
