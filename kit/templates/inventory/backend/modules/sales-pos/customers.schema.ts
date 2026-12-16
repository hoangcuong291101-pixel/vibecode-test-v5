import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { hasUpdate, requiredText, UPDATE_EMPTY } from '../../core/pure/common';

export function normalizeCustomerPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s.-]+/g, '');
  if (cleaned === '') return '';
  if (!/^0\d{8,10}$/.test(cleaned)) return null;
  return cleaned;
}

export const customerPhoneSchema = z
  .string({ error: INVALID_DATA })
  .transform((raw, ctx) => {
    const normalized = normalizeCustomerPhone(raw);
    if (normalized === null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Số điện thoại không hợp lệ.',
      });
      return z.NEVER;
    }
    return normalized;
  });

export const createCustomerSchema = z.object(
  {
    name: requiredText(100, 'Hãy nhập tên khách hàng.', 'Tên tối đa 100 ký tự.'),
    phone: customerPhoneSchema.optional().default(''),
    note: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
      .optional()
      .default(''),
  },
  { error: INVALID_DATA },
);

export const updateCustomerSchema = z
  .object(
    {
      name: requiredText(100, 'Hãy nhập tên khách hàng.', 'Tên tối đa 100 ký tự.').optional(),
      phone: customerPhoneSchema.optional(),
      note: z
        .string({ error: INVALID_DATA })
        .trim()
        .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
        .optional(),
    },
    { error: INVALID_DATA },
  )
  .refine(hasUpdate, UPDATE_EMPTY);

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
