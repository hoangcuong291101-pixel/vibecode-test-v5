import { z } from 'zod';
import { detectImageType } from '../../core/pure/utils/image-types';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { positiveIdSchema } from '../../core/pure/common';

const AVATAR_INVALID = 'Ảnh không hợp lệ.';
const TOO_MANY_COMMENT_IMAGES = 'Mỗi bình luận tối đa 4 ảnh.';
export const MAX_COMMENT_IMAGES = 4;
export const commentImageCountSchema = z.number().max(MAX_COMMENT_IMAGES, TOO_MANY_COMMENT_IMAGES);

export const uploadPurposeSchema = z.enum(['avatar', 'comment'], { error: INVALID_DATA });
export const setAvatarSchema = z.object({
  fileId: positiveIdSchema(AVATAR_INVALID),
}, { error: INVALID_DATA });

export const commentFileIds = z
  .array(positiveIdSchema(), { error: INVALID_DATA })
  .nullish()
  .transform((ids) => [...new Set(ids ?? [])])
  .refine((ids) => commentImageCountSchema.safeParse(ids.length).success, TOO_MANY_COMMENT_IMAGES).default([]);

export type SetAvatarInput = z.output<typeof setAvatarSchema>;

export type UploadPurpose = z.output<typeof uploadPurposeSchema>;

const MEBIBYTE = 1024 * 1024;
const IMAGE_LIMIT_MB = { avatar: 2, comment: 5 } as const;
export const NO_FILE = 'Vui lòng chọn một tệp.';
export const NOT_AN_IMAGE = 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.';

export function imageLimitBytes(purpose: UploadPurpose): number {
  return IMAGE_LIMIT_MB[purpose] * MEBIBYTE;
}

export function imageUploadSizeSchema(purpose: UploadPurpose) {
  return z.number({ error: NO_FILE }).int(NO_FILE).min(1, NO_FILE)
    .max(imageLimitBytes(purpose), `Ảnh tối đa ${IMAGE_LIMIT_MB[purpose]} MB.`);
}

const commentImageUploadSchema = z.object({
  sizeBytes: imageUploadSizeSchema('comment'),
  signature: z.instanceof(Uint8Array, { error: NOT_AN_IMAGE }),
}).transform(({ sizeBytes, signature }, context) => {
  const contentType = detectImageType(signature);
  if (!contentType) {
    context.addIssue({ code: 'custom', path: ['signature'], message: NOT_AN_IMAGE });
    return z.NEVER;
  }
  return { sizeBytes, contentType };
});

// The Worker checks the universal limit and signature before reading the purpose.
const avatarImageUploadSchema = commentImageUploadSchema.pipe(z.object({
  sizeBytes: imageUploadSizeSchema('avatar'),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
}));

export function imageUploadSchema(purpose: UploadPurpose) {
  return purpose === 'avatar' ? avatarImageUploadSchema : commentImageUploadSchema;
}
