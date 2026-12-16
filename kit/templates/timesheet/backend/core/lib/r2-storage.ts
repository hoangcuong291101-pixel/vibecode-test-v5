import type { ObjectStorage } from './storage';

export function createR2Storage(bucket: R2Bucket): ObjectStorage {
  return {
    async put(key, bytes, { contentType }) {
      await bucket.put(key, bytes, { httpMetadata: { contentType } });
    },
    async get(key) {
      const object = await bucket.get(key);
      return object ? { body: object.body, contentType: object.httpMetadata?.contentType } : null;
    },
    delete(keys) {
      return bucket.delete(keys);
    },
  };
}
