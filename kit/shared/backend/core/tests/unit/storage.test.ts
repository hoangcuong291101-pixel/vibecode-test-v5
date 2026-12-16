import { describe, expect, it, vi } from 'vitest';
import { deleteObjects, putImage } from '../../lib/storage';
import type { ObjectStorage } from '../../lib/storage';

describe('image storage with an injected adapter', () => {
  it('stores the bytes and type under a generated key and deletes by key', async () => {
    const objects = new Map<string, { body: ReadableStream; contentType: string }>();
    const storage: ObjectStorage = {
      async put(key, bytes, metadata) {
        objects.set(key, { body: new Response(bytes.slice().buffer).body!, contentType: metadata.contentType });
      },
      async get(key) {
        return objects.get(key) ?? null;
      },
      async delete(keys) {
        for (const key of keys) objects.delete(key);
      },
    };
    const key = await putImage(storage, 'avatar/10', new Uint8Array([1, 10]), 'image/png');
    expect(key).toMatch(/^avatar\/10\/[0-9a-f-]{36}$/);
    const object = await storage.get(key);
    expect(object?.contentType).toBe('image/png');
    expect(new Uint8Array(await new Response(object?.body).arrayBuffer())).toEqual(new Uint8Array([1, 10]));
    await deleteObjects(storage, [key]);
    expect(await storage.get(key)).toBeNull();
  });

  it('skips empty deletes and records provider errors after metadata removal', async () => {
    const storage: ObjectStorage = { put: vi.fn(), get: vi.fn(), delete: vi.fn().mockRejectedValue(new Error('provider error')) };
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await deleteObjects(storage, []);
      expect(storage.delete).not.toHaveBeenCalled();
      await deleteObjects(storage, ['picture']);
      expect(storage.delete).toHaveBeenCalledWith(['picture']);
      expect(logged).toHaveBeenCalled();
    } finally {
      logged.mockRestore();
    }
  });
});
