import { z } from 'zod';
import { ContactTypeSchema, NoteTypeSchema } from 'backend/contract';
import type { Role } from '../../core/api/types';

export const contactFormSchema = z.object({
  type: ContactTypeSchema.default('person'),
  name: z
    .string()
    .trim()
    .min(1, 'Tên khách hàng không được để trống.')
    .max(120, 'Tên khách hàng tối đa 120 ký tự.'),
  company: z.string().trim().max(120, 'Tên công ty tối đa 120 ký tự.').optional().default(''),
  phone: z.string().trim().max(30, 'Số điện thoại tối đa 30 ký tự.').optional().default(''),
  email: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Email chưa đúng định dạng.')
    .optional()
    .default(''),
  ownerId: z.number().int().positive().optional(),
  labelIds: z.array(z.number().int().positive()).optional().default([]),
});

export const noteFormSchema = z.object({
  type: NoteTypeSchema.default('call'),
  content: z
    .string()
    .trim()
    .min(1, 'Nội dung ghi chú không được để trống.')
    .max(2000, 'Nội dung ghi chú tối đa 2000 ký tự.'),
});

export const canEditContact = (role: Role, currentUserId: number, ownerId: number): boolean =>
  role === 'owner' || role === 'manager' || currentUserId === ownerId;

export const canChangeContactOwner = (role: Role): boolean => role === 'owner' || role === 'manager';

export const canEditNote = (role: Role, currentUserId: number, authorId: number): boolean =>
  role === 'owner' || role === 'manager' || currentUserId === authorId;

export const canManageLabels = (role: Role): boolean => role === 'owner' || role === 'manager';

export function formatDeleteContactError(status: number, serverMessage?: string): string {
  if (status === 409) {
    return serverMessage || 'Không thể xoá khách hàng vì vẫn còn cơ hội đang mở.';
  }
  return 'Không thể xoá khách hàng. Vui lòng thử lại.';
}
