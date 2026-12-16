import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveIdSchema, requiredText } from '../../core/pure/common';

const BODY_TOO_LONG = 'Bình luận tối đa 2000 ký tự.';
const TOO_MANY_COMMENT_IMAGES = 'Mỗi bình luận tối đa 4 ảnh.';
const commentFileIds = z
  .array(positiveIdSchema(), { error: INVALID_DATA })
  .nullish()
  .transform((ids) => [...new Set(ids ?? [])])
  .refine((ids) => ids.length <= 4, TOO_MANY_COMMENT_IMAGES)
  .default([]);

export const addCommentSchema = z.object({
  fileIds: commentFileIds,
  body: z.unknown().transform((value) => typeof value === 'string' ? value.trim() : '')
    .refine((value) => lengthOf(value) <= 2000, BODY_TOO_LONG).default(''),
}, { error: INVALID_DATA })
  .refine((input) => input.body !== '' || input.fileIds.length > 0, {
    path: ['body'],
    error: 'Nhập bình luận hoặc gắn ảnh.',
  });

export const editCommentSchema = z.object({
  body: requiredText(2000, 'Bình luận không được để trống.', BODY_TOO_LONG),
}, { error: INVALID_DATA });

export type AddCommentInput = z.output<typeof addCommentSchema>;
export type EditCommentInput = z.output<typeof editCommentSchema>;

