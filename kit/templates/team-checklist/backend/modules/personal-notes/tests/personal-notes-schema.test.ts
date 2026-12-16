// Layer 1: specs/SPEC.md "Luật dữ liệu" Examples for notes.
import { describe, expect, it } from 'vitest';
import { createNoteSchema, updateNoteSchema } from '../personal-notes.schema';
import { firstError, INVALID, times } from '../../../core/tests/support/first-error';

const TITLE_EMPTY = 'Tiêu đề không được để trống.';
const TITLE_LONG = 'Tiêu đề tối đa 120 ký tự.';
const BODY_LONG = 'Nội dung tối đa 5000 ký tự.';

describe('note title', () => {
  it.each(['', '   '])('%j → Tiêu đề không được để trống.', (title) => {
    expect(firstError(createNoteSchema, { title })).toBe(TITLE_EMPTY);
    expect(firstError(updateNoteSchema, { title })).toBe(TITLE_EMPTY);
  });
  it.each([[' Sổ ', 'Sổ'], [times('x', 120), times('x', 120)], [times('🧪', 120), times('🧪', 120)]])('%j is stored as %j', (title, stored) => {
    expect(createNoteSchema.parse({ title }).title).toBe(stored);
    expect(updateNoteSchema.parse({ title }).title).toBe(stored);
  });
  it.each([times('x', 121), times('🧪', 121)])('121 code points → Tiêu đề tối đa 120 ký tự.', (title) => {
    expect(firstError(createNoteSchema, { title })).toBe(TITLE_LONG);
    expect(firstError(updateNoteSchema, { title })).toBe(TITLE_LONG);
  });
});

describe('note body', () => {
  it.each(['', ' Chữ ', times('🧪', 5000), '<b>qa</b>\n\tdòng'])('%j is kept exactly', (body) => {
    expect(createNoteSchema.parse({ title: 'A', body }).body).toBe(body);
    expect(updateNoteSchema.parse({ body }).body).toBe(body);
  });
  it.each([times('x', 5001), times('🧪', 5001)])('5001 code points → Nội dung tối đa 5000 ký tự.', (body) => {
    expect(firstError(createNoteSchema, { title: 'A', body })).toBe(BODY_LONG);
    expect(firstError(updateNoteSchema, { body })).toBe(BODY_LONG);
  });
  it('omitted on create → ""; omitted on edit stays omitted; a number → invalid data', () => {
    expect(createNoteSchema.parse({ title: 'A' })).toEqual({ title: 'A', body: '' });
    expect(updateNoteSchema.parse({ title: 'A' })).toEqual({ title: 'A' });
    expect(firstError(createNoteSchema, { title: 'A', body: 1 })).toBe(INVALID);
    expect(firstError(updateNoteSchema, { body: 1 })).toBe(INVALID);
  });
  it.each([[], 'text', null])('body shape %j → invalid data', (body) => {
    expect(firstError(createNoteSchema, body)).toBe(INVALID);
    expect(firstError(updateNoteSchema, body)).toBe(INVALID);
  });
});

