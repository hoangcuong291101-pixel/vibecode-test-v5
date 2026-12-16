import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { hasUpdate, UPDATE_EMPTY } from '../../core/pure/common';

export const RECEIPT_SIZES = ['a5', 'k80'] as const;

export const shopAddressSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine((v) => lengthOf(v) <= 200, 'Địa chỉ tối đa 200 ký tự.');

export const shopPhoneSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine((v) => v.length <= 20 && /^[0-9 .+\-]*$/.test(v), 'Số điện thoại không hợp lệ.');

export const shopFooterSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine(
    (v) => lengthOf(v) <= 200 && v.split(/\r?\n/).length <= 3,
    'Chân phiếu tối đa 200 ký tự và 3 dòng.',
  );

export const receiptSizeSchema = z.enum(RECEIPT_SIZES, { error: INVALID_DATA });

export const updateShopSettingsSchema = z
  .object(
    {
      address: shopAddressSchema.optional(),
      phone: shopPhoneSchema.optional(),
      receiptFooter: shopFooterSchema.optional(),
      receiptSize: receiptSizeSchema.optional(),
    },
    { error: INVALID_DATA },
  )
  .refine(hasUpdate, UPDATE_EMPTY);

export type UpdateShopSettingsInput = z.infer<typeof updateShopSettingsSchema>;
