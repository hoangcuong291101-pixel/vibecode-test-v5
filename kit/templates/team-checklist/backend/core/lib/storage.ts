// Shared object storage contract and pure helpers.
import type { ImageKind } from '../pure/utils/image-types';

export type StorageObject = { body: ReadableStream; contentType?: string };
export type ObjectStorage = {
  put(key: string, bytes: Uint8Array, metadata: { contentType: string }): Promise<void>;
  get(key: string): Promise<StorageObject | null>;
  delete(keys: string[]): Promise<void>;
};

// Keeps the name only for display: path parts and control characters removed, at most 100 characters.
export function cleanName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex -- intentionally strips ASCII control characters from filenames -- strip control chars from filename
  const text = base.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return [...text].slice(0, 100).join('') || 'anh';
}

// Stores the bytes under a random key (never the original name) and returns the key.
export async function putImage(bucket: ObjectStorage, prefix: string, bytes: Uint8Array, contentType: ImageKind): Promise<string> {
  const key = `${prefix}/${crypto.randomUUID()}`;
  await bucket.put(key, bytes, { contentType });
  return key;
}

// The metadata removal has already succeeded. Log any orphan keys for cleanup.
export async function deleteObjects(bucket: ObjectStorage, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  try {
    await bucket.delete(keys);
  } catch (error) {
    console.error('Object storage delete failed', keys, error);
  }
}
