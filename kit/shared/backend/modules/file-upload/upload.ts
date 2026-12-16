// Image upload validation and multipart reading for file-upload module.
import { BusinessError } from '../../core/errors';
import { cleanName } from '../../core/lib/storage';
import { parseInput } from '../../core/helpers/input';
import { imageLimitBytes, imageUploadSchema, imageUploadSizeSchema, NO_FILE } from './file-upload.schema';
import type { UploadPurpose } from './file-upload.schema';
import type { ImageKind } from '../../core/pure/utils/image-types';

const FORM_OVERHEAD = 64 * 1024;

export function assertImageUploadSize(sizeBytes: number, purpose: UploadPurpose): void {
  const parsed = imageUploadSizeSchema(purpose).safeParse(sizeBytes);
  if (parsed.success) return;
  const issue = parsed.error.issues[0];
  throw new BusinessError(issue?.code === 'too_big' ? 413 : 400, issue?.message ?? NO_FILE);
}

export async function readImageUpload(
  request: Request,
  parseBody: () => Promise<Record<string, string | File | (string | File)[]>>,
): Promise<{ bytes: Uint8Array; contentType: ImageKind; originalName: string; fields: Record<string, string> }> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  const maxBytes = imageLimitBytes('comment');
  if (declared > maxBytes + FORM_OVERHEAD) assertImageUploadSize(maxBytes + 1, 'comment');
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('multipart/form-data')) throw new BusinessError(400, NO_FILE);
  const form = await parseBody().catch(() => null);
  const file = form?.file;
  if (!form || !(file instanceof File)) throw new BusinessError(400, NO_FILE);
  assertImageUploadSize(file.size, 'comment');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { contentType } = parseInput(imageUploadSchema('comment'), { sizeBytes: file.size, signature: bytes });
  const fields: Record<string, string> = {};
  for (const [name, value] of Object.entries(form)) if (typeof value === 'string') fields[name] = value;
  return { bytes, contentType, originalName: cleanName(file.name), fields };
}
