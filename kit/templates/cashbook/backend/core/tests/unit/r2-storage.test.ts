import { describe, expect, it, vi } from 'vitest';
import { createR2Storage } from '../../lib/r2-storage';

describe('createR2Storage', () => {
  it('puts bytes with httpMetadata.contentType', async () => {
    const put = vi.fn().mockResolvedValue(undefined);
    const bucket = { put, get: vi.fn(), delete: vi.fn() } as unknown as R2Bucket;
    const storage = createR2Storage(bucket);
    const bytes = new Uint8Array([1, 2, 3]);

    await storage.put('avatar/1/abc', bytes, { contentType: 'image/png' });

    expect(put).toHaveBeenCalledWith('avatar/1/abc', bytes, {
      httpMetadata: { contentType: 'image/png' },
    });
  });

  it('gets object body and contentType, or null when missing', async () => {
    const body = new ReadableStream();
    const get = vi
      .fn()
      .mockResolvedValueOnce({ body, httpMetadata: { contentType: 'image/webp' } })
      .mockResolvedValueOnce({ body, httpMetadata: undefined })
      .mockResolvedValueOnce(null);
    const bucket = { put: vi.fn(), get, delete: vi.fn() } as unknown as R2Bucket;
    const storage = createR2Storage(bucket);

    expect(await storage.get('k1')).toEqual({ body, contentType: 'image/webp' });
    expect(await storage.get('k2')).toEqual({ body, contentType: undefined });
    expect(await storage.get('k3')).toBeNull();
  });

  it('deletes keys via bucket.delete', async () => {
    const del = vi.fn().mockResolvedValue(undefined);
    const bucket = { put: vi.fn(), get: vi.fn(), delete: del } as unknown as R2Bucket;
    const storage = createR2Storage(bucket);

    await storage.delete(['a', 'b']);

    expect(del).toHaveBeenCalledWith(['a', 'b']);
  });
});
