import { describe, expect, it } from 'vitest';
import {
  CreateContactSchema,
  CreateLabelSchema,
  CreateNoteSchema,
  UpdateContactSchema,
  UpdateLabelSchema,
  UpdateNoteSchema,
} from '../contacts.schema';

describe('contacts schemas', () => {
  it('R1: CreateContactSchema accepts valid person/company and rejects empty name or bad email', () => {
    expect(CreateContactSchema.safeParse({ name: '  Nguyễn Văn A  ', email: 'a@b.vn' }).success).toBe(true);
    expect(CreateContactSchema.safeParse({ type: 'company', name: 'Công ty X' }).success).toBe(true);
    expect(CreateContactSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(CreateContactSchema.safeParse({ name: 'A', email: 'khong-hop-le' }).success).toBe(false);
    expect(CreateContactSchema.safeParse({ name: 'A', type: 'other' }).success).toBe(false);
    expect(UpdateContactSchema.safeParse({}).success).toBe(false);
  });

  it('R4: CreateLabelSchema validates label name and color', () => {
    expect(CreateLabelSchema.safeParse({ name: 'VIP', color: 'teal' }).success).toBe(true);
    expect(CreateLabelSchema.safeParse({ name: '' }).success).toBe(false);
    expect(CreateLabelSchema.safeParse({ name: 'a'.repeat(41) }).success).toBe(false);
    expect(CreateLabelSchema.safeParse({ name: 'VIP', color: 'neon' }).success).toBe(false);
    expect(UpdateLabelSchema.safeParse({}).success).toBe(false);
  });

  it('R5: CreateNoteSchema validates type, content and notedAt', () => {
    expect(CreateNoteSchema.safeParse({ type: 'call', content: 'Đã gọi tư vấn' }).success).toBe(true);
    expect(CreateNoteSchema.safeParse({ type: 'meeting', content: 'Họp demo', notedAt: '2026-12-01T09:00:00Z' }).success).toBe(true);
    expect(CreateNoteSchema.safeParse({ type: 'sms', content: 'Hi' }).success).toBe(false);
    expect(CreateNoteSchema.safeParse({ type: 'call', content: '   ' }).success).toBe(false);
    expect(CreateNoteSchema.safeParse({ type: 'call', content: 'ok', notedAt: 'not-a-date' }).success).toBe(false);
    expect(UpdateNoteSchema.safeParse({}).success).toBe(false);
  });
});
