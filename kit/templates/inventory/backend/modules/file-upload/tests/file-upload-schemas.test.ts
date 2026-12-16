// Layer 1: rows of template_dev/features/file-upload.md "Examples" decided by schemas and pure helpers.
import { describe, expect, it } from 'vitest';
import { commentFileIds, imageUploadSchema, imageUploadSizeSchema, setAvatarSchema, uploadPurposeSchema } from '../file-upload.schema';
import { detectImageType } from '../../../core/pure/utils/image-types';
import { firstError, INVALID } from '../../../core/tests/support/first-error';

const NOT_AN_IMAGE = 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.';
const NO_FILE = 'Vui lòng chọn một tệp.';
const bytes = (...values: number[]) => new Uint8Array([...values, ...new Array(12).fill(0)]);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

const SIGNATURES: [string, Uint8Array, string][] = [
  ['JPEG', bytes(0xff, 0xd8, 0xff, 0xe0), 'image/jpeg'],
  ['PNG', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), 'image/png'],
  ['WEBP', bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')), 'image/webp'],
  ['GIF87a', bytes(...ascii('GIF87a')), 'image/gif'],
  ['GIF89a', bytes(...ascii('GIF89a')), 'image/gif'],
];

describe('image type from the bytes', () => {
  it.each(SIGNATURES)('%s is accepted', (_, signature, type) => {
    expect(detectImageType(signature)).toBe(type);
    expect(imageUploadSchema('comment').parse({ sizeBytes: 20, signature })).toEqual({ sizeBytes: 20, contentType: type });
    expect(imageUploadSchema('avatar').parse({ sizeBytes: 20, signature })).toEqual({ sizeBytes: 20, contentType: type });
  });
  it.each([
    ['SVG', new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['PDF renamed to .png', new TextEncoder().encode('%PDF-1.7 fake')],
    ['truncated PNG', new Uint8Array([0x89, 0x50, 0x4e, 0x47])],
    ['GIF88a', bytes(...ascii('GIF88a'))],
  ])('%s → Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.', (_, signature) => {
    expect(detectImageType(signature)).toBeNull();
    expect(firstError(imageUploadSchema('comment'), { sizeBytes: 20, signature })).toBe(NOT_AN_IMAGE);
  });
});

describe('image size', () => {
  it('avatar accepts 2,097,152 bytes and refuses 2,097,153', () => {
    expect(firstError(imageUploadSizeSchema('avatar'), 2_097_152)).toBeNull();
    expect(firstError(imageUploadSizeSchema('avatar'), 2_097_153)).toBe('Ảnh tối đa 2 MB.');
  });
  it('comment accepts 5,242,880 bytes and refuses 5,242,881', () => {
    expect(firstError(imageUploadSizeSchema('comment'), 5_242_880)).toBeNull();
    expect(firstError(imageUploadSizeSchema('comment'), 5_242_881)).toBe('Ảnh tối đa 5 MB.');
  });
  it('an empty file → Vui lòng chọn một tệp.', () => {
    expect(firstError(imageUploadSizeSchema('comment'), 0)).toBe(NO_FILE);
    expect(firstError(imageUploadSizeSchema('avatar'), 0)).toBe(NO_FILE);
  });
});

describe('purpose', () => {
  it.each(['avatar', 'comment'])('%s is accepted', (purpose) => {
    expect(uploadPurposeSchema.parse(purpose)).toBe(purpose);
  });
  it.each([undefined, 'Avatar', 'document', '', ['avatar', 'avatar']])('%j → invalid data', (purpose) => {
    expect(firstError(uploadPurposeSchema, purpose)).toBe(INVALID);
  });
});

describe('comment fileIds', () => {
  it('null, omitted or [] give no files; duplicates collapse before counting', () => {
    expect(commentFileIds.parse(null)).toEqual([]);
    expect(commentFileIds.parse(undefined)).toEqual([]);
    expect(commentFileIds.parse([])).toEqual([]);
    expect(commentFileIds.parse([1, 1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
  });
  it('five distinct ids → Mỗi bình luận tối đa 4 ảnh.', () => {
    expect(firstError(commentFileIds, [1, 2, 3, 4, 5])).toBe('Mỗi bình luận tối đa 4 ảnh.');
  });
  it.each([['"1"', '1'], ['[0]', [0]], ['[-1]', [-1]], ['[1.5]', [1.5]], ['["1"]', ['1']], ['[null]', [null]]])('%s → invalid data', (_, fileIds) => {
    expect(firstError(commentFileIds, fileIds)).toBe(INVALID);
  });
});

describe('avatar fileId', () => {
  it('a positive integer is accepted (ownership is checked by the service)', () => {
    expect(setAvatarSchema.parse({ fileId: 1 })).toEqual({ fileId: 1 });
  });
  it.each([undefined, '1', 0, 1.5, -1, null])('%j → Ảnh không hợp lệ.', (fileId) => {
    expect(firstError(setAvatarSchema, { fileId })).toBe('Ảnh không hợp lệ.');
  });
  it.each([[], 'text', null])('body %j → invalid data', (body) => {
    expect(firstError(setAvatarSchema, body)).toBe(INVALID);
  });
});
