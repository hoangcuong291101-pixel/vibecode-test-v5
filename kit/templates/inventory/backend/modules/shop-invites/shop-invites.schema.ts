import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { requiredText } from '../../core/pure/common';

// Mã mời 8 ký tự (bỏ chữ/số dễ nhầm), người dùng có thể gõ thường, có dấu cách hoặc gạch ngang.
export const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const INVITE_NOT_FOUND = 'Mã mời không đúng hoặc đã hết hạn.';

export function normalizeInviteCode(raw: string): string | null {
  const cleaned = raw.toUpperCase().replace(/[\s-]+/g, '');
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(cleaned) ? cleaned : null;
}

export function formatInviteCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

export type OpenInvite = { code: string; createdAt: string };
export type InvitePreview = { workspaceName: string; memberCount: number; alreadyMember: boolean };

// Tạo mã mới và vào cửa hàng không cần dữ liệu: chỉ nhận thân rỗng hoặc {}.
export const emptyInviteBodySchema = z.object({}, { error: INVALID_DATA }).strict();
export type EmptyInviteBody = z.output<typeof emptyInviteBodySchema>;

// Tên cửa hàng ở màn Bắt đầu: cùng giới hạn với tên nhóm (team-workspace), câu báo lỗi gọi là "cửa hàng".
export const shopNameSchema = z.object(
  { name: requiredText(60, 'Tên cửa hàng không được để trống.', 'Tên cửa hàng tối đa 60 ký tự.') },
  { error: INVALID_DATA },
);
