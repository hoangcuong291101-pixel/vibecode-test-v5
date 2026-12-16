// Layer 1: every row of template_dev/features/comments.md "Examples" that a schema decides (team-checklist posts with uploads).
import { describe, expect, it } from 'vitest';
import { addCommentSchema, editCommentSchema } from '../comments.schema';
import { firstError, INVALID, times } from '../../../core/tests/support/first-error';

const EMPTY = 'Bình luận không được để trống.';
const TOO_LONG = 'Bình luận tối đa 2000 ký tự.';
const TEXT_OR_IMAGE = 'Nhập bình luận hoặc gắn ảnh.';

describe('post and edit text', () => {
  it('trims to one code point', () => {
    expect(addCommentSchema.parse({ body: '  Á  ' }).body).toBe('Á');
    expect(editCommentSchema.parse({ body: '  Á  ' }).body).toBe('Á');
  });
  it('accepts 2000 code points and refuses 2001', () => {
    expect(firstError(addCommentSchema, { body: times('🧪', 2000) })).toBeNull();
    expect(firstError(editCommentSchema, { body: times('🧪', 2000) })).toBeNull();
    expect(firstError(addCommentSchema, { body: times('🧪', 2001) })).toBe(TOO_LONG);
    expect(firstError(editCommentSchema, { body: times('🧪', 2001) })).toBe(TOO_LONG);
  });
  it('keeps markup and the inner newline literally', () => {
    const body = '  <b>Lan</b>\nĐã gửi  ';
    expect(addCommentSchema.parse({ body }).body).toBe('<b>Lan</b>\nĐã gửi');
    expect(editCommentSchema.parse({ body }).body).toBe('<b>Lan</b>\nĐã gửi');
  });
});

describe('empty text', () => {
  const blanks: [string, Record<string, unknown>][] = [
    ['omitted', {}], ['null', { body: null }], ['42', { body: 42 }], ['[]', { body: [] }], ['""', { body: '' }], ['"   "', { body: '   ' }],
  ];
  it.each(blanks)('edit with %s → Bình luận không được để trống.', (_, input) => {
    expect(firstError(editCommentSchema, input)).toBe(EMPTY);
  });
  it.each(blanks)('post with %s and no attachment → Nhập bình luận hoặc gắn ảnh.', (_, input) => {
    expect(firstError(addCommentSchema, input)).toBe(TEXT_OR_IMAGE);
    expect(firstError(addCommentSchema, { ...input, fileIds: [] })).toBe(TEXT_OR_IMAGE);
  });
  it('post with an empty body and one attachment is accepted with an empty body', () => {
    expect(addCommentSchema.parse({ body: '', fileIds: [7] })).toEqual({ body: '', fileIds: [7] });
  });
  it('post with 2001 letters and one attachment → too long', () => {
    expect(firstError(addCommentSchema, { body: times('x', 2001), fileIds: [7] })).toBe(TOO_LONG);
  });
});

describe('body shape', () => {
  it.each([[], 'text', 1, null])('%j → invalid data', (body) => {
    expect(firstError(addCommentSchema, body)).toBe(INVALID);
    expect(firstError(editCommentSchema, body)).toBe(INVALID);
  });
});
