import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveMoneySchema } from '../../core/pure/money';

export const TRANSACTION_TYPES = ['income', 'expense', 'transfer'] as const;
export type TransactionFormType = (typeof TRANSACTION_TYPES)[number];

const dateSchema = z
  .string({ error: 'Ngày không hợp lệ.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ.');

const noteSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine((v) => lengthOf(v) <= 200, 'Ghi chú tối đa 200 ký tự.');

const positiveInt = (msg: string) =>
  z.number({ error: msg }).int(msg).positive(msg);

export const createTransactionSchema = z
  .object(
    {
      type: z.enum(TRANSACTION_TYPES, { error: 'Loại giao dịch không hợp lệ.' }),
      amount: positiveMoneySchema('Số tiền'),
      walletId: positiveInt('Vui lòng chọn ví.'),
      toWalletId: positiveInt('Vui lòng chọn ví nhận.').nullable().optional(),
      categoryId: positiveInt('Vui lòng chọn hạng mục.').nullable().optional(),
      date: dateSchema,
      note: noteSchema.optional().default(''),
    },
    { error: INVALID_DATA },
  )
  .superRefine((val, ctx) => {
    if (val.type === 'transfer') {
      if (!val.toWalletId) {
        ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: 'Vui lòng chọn ví nhận.' });
      } else if (val.toWalletId === val.walletId) {
        ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: 'Ví nhận phải khác ví chuyển.' });
      }
      if (val.categoryId !== undefined && val.categoryId !== null) {
        ctx.addIssue({ code: 'custom', path: ['categoryId'], message: INVALID_DATA });
      }
    } else {
      if (!val.categoryId) {
        ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Vui lòng chọn hạng mục.' });
      }
      if (val.toWalletId !== undefined && val.toWalletId !== null) {
        ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: INVALID_DATA });
      }
    }
  });

export const updateTransactionSchema = z.object(
  {
    type: z.enum(TRANSACTION_TYPES, { error: 'Loại giao dịch không hợp lệ.' }).optional(),
    amount: positiveMoneySchema('Số tiền').optional(),
    walletId: positiveInt('Vui lòng chọn ví.').optional(),
    toWalletId: positiveInt('Vui lòng chọn ví nhận.').nullable().optional(),
    categoryId: positiveInt('Vui lòng chọn hạng mục.').nullable().optional(),
    date: dateSchema.optional(),
    note: noteSchema.optional(),
  },
  { error: INVALID_DATA },
);

export type CreateTransactionInput = z.output<typeof createTransactionSchema>;
export type UpdateTransactionInput = z.output<typeof updateTransactionSchema>;
