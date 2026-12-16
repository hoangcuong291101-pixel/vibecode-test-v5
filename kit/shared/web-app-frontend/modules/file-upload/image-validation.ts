import { imageUploadSchema, NOT_AN_IMAGE } from "backend/contract";
import type { UploadPurpose } from "backend/contract";
import { IMAGE_SIGNATURE_BYTES } from "backend/contract";

export async function validateImage(file: File, purpose: UploadPurpose): Promise<string | undefined> {
  let signature: Uint8Array;
  try {
    signature = new Uint8Array(await file.slice(0, IMAGE_SIGNATURE_BYTES).arrayBuffer());
  } catch {
    return NOT_AN_IMAGE;
  }
  const parsed = imageUploadSchema(purpose).safeParse({ sizeBytes: file.size, signature });
  return parsed.success ? undefined : parsed.error.issues[0]?.message;
}
