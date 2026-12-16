import { describe, expect, it } from 'vitest';
import { NO_FILE, NOT_AN_IMAGE } from "backend/contract";
import { validateImage } from '../image-validation';

const MIB = 1024 * 1024;
const SIGNATURES = {
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  gif87a: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61],
  gif89a: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
  webp: [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};

// A file of `size` bytes that starts with `head`. The browser type is ignored: only the bytes count.
function file(head: number[], size = Math.max(head.length, 16), type = 'application/octet-stream'): File {
  const bytes = new Uint8Array(size);
  bytes.set(head.slice(0, size));
  return new File([bytes], 'upload.bin', { type });
}

describe('validateImage', () => {
  it.each(Object.entries(SIGNATURES))('accepts a %s by its bytes, for both purposes', async (_, head) => {
    expect(await validateImage(file(head), 'avatar')).toBeUndefined();
    expect(await validateImage(file(head), 'comment')).toBeUndefined();
  });

  it('U1 accepts PNG bytes sent with a generic type and name', async () => {
    expect(await validateImage(file(SIGNATURES.png, 32, ''), 'comment')).toBeUndefined();
  });

  it('rejects an empty file', async () => {
    expect(await validateImage(new File([], 'empty.png', { type: 'image/png' }), 'avatar')).toBe(NO_FILE);
  });

  it.each([
    ['SVG', Array.from(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))],
    ['PDF renamed to .png', [0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]],
    ['GIF with a wrong version', [0x47, 0x49, 0x46, 0x38, 0x38, 0x61]],
    ['RIFF that is not WEBP', [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]],
  ])('rejects %s', async (_, head) => {
    expect(await validateImage(file(head, head.length, 'image/png'), 'comment')).toBe(NOT_AN_IMAGE);
  });

  it('rejects a truncated PNG signature', async () => {
    expect(await validateImage(file(SIGNATURES.png.slice(0, 4), 4, 'image/png'), 'avatar')).toBe(NOT_AN_IMAGE);
  });

  it('avatar: accepts 2 MiB and rejects one byte more', async () => {
    expect(await validateImage(file(SIGNATURES.png, 2 * MIB), 'avatar')).toBeUndefined();
    expect(await validateImage(file(SIGNATURES.png, 2 * MIB + 1), 'avatar')).toBe('Ảnh tối đa 2 MB.');
  });

  it('comment image: accepts 5 MiB and rejects one byte more', async () => {
    expect(await validateImage(file(SIGNATURES.jpeg, 5 * MIB), 'comment')).toBeUndefined();
    expect(await validateImage(file(SIGNATURES.jpeg, 5 * MIB + 1), 'comment')).toBe('Ảnh tối đa 5 MB.');
  });

  it('a file over the size limit is reported by size before its bytes are checked', async () => {
    expect(await validateImage(file([0x00], 5 * MIB + 1), 'comment')).toBe('Ảnh tối đa 5 MB.');
  });

  it('treats a file that cannot be read as not an image', async () => {
    const unreadable = {
      size: 10,
      slice: () => ({ arrayBuffer: () => Promise.reject(new Error('NotReadableError')) }),
    } as unknown as File;
    expect(await validateImage(unreadable, 'avatar')).toBe(NOT_AN_IMAGE);
  });
});
