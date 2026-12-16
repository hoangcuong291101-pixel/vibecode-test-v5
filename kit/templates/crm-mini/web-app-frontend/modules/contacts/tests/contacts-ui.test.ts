import { describe, expect, it } from 'vitest';
import {
  canEditContact,
  canEditNote,
  canManageLabels,
  contactFormSchema,
  formatDeleteContactError,
  noteFormSchema,
} from '../contacts-ui';

describe('contacts frontend helpers & validation', () => {
  it('U1: validates contact form fields with Vietnamese error messages', () => {
    expect(contactFormSchema.safeParse({ type: 'person', name: 'Anh Minh', email: 'minh@cty.vn' }).success).toBe(true);
    expect(contactFormSchema.safeParse({ type: 'person', name: '   ', email: '' }).success).toBe(false);
    expect(contactFormSchema.safeParse({ type: 'person', name: 'Anh Minh', email: 'khong-dung' }).success).toBe(false);
  });

  it('U2: computes edit/delete permissions for contact, notes and labels by role', () => {
    expect(canEditContact('member', 10, 10)).toBe(true);
    expect(canEditContact('member', 10, 11)).toBe(false);
    expect(canEditContact('manager', 10, 11)).toBe(true);
    expect(canEditContact('owner', 10, 11)).toBe(true);

    expect(canEditNote('member', 10, 10)).toBe(true);
    expect(canEditNote('member', 10, 11)).toBe(false);
    expect(canEditNote('manager', 10, 11)).toBe(true);

    expect(canManageLabels('member')).toBe(false);
    expect(canManageLabels('manager')).toBe(true);
    expect(canManageLabels('owner')).toBe(true);

    expect(noteFormSchema.safeParse({ type: 'call', content: 'Đã gọi' }).success).toBe(true);
    expect(noteFormSchema.safeParse({ type: 'call', content: '  ' }).success).toBe(false);
  });

  it('U3: formats 409 open-deal conflict error clearly', () => {
    expect(formatDeleteContactError(409, 'Khách còn cơ hội đang mở')).toContain('cơ hội đang mở');
    expect(formatDeleteContactError(500, '')).toBe('Không thể xoá khách hàng. Vui lòng thử lại.');
  });
});
