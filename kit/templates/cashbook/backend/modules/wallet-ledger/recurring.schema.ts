import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveMoneySchema } from '../../core/pure/money';
import { TRANSACTION_TYPES } from './transactions.schema';

export const RECURRENCE_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type RecurrenceFrequency = (typeof RECURRENCE_FREQUENCIES)[number];

const dateSchema = z
  .string({ error: 'Ngày bắt đầu không hợp lệ.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày bắt đầu không hợp lệ.');

const endDateSchema = z
  .string({ error: 'Ngày kết thúc không hợp lệ.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày kết thúc không hợp lệ.');

const noteSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine((v) => lengthOf(v) <= 200, 'Ghi chú tối đa 200 ký tự.');

const positiveInt = (msg: string) => z.number({ error: msg }).int(msg).positive(msg);

export const createRecurringSchema = z
  .object(
    {
      type: z.enum(TRANSACTION_TYPES, { error: 'Loại giao dịch không hợp lệ.' }),
      amount: positiveMoneySchema('Số tiền'),
      walletId: positiveInt('Vui lòng chọn ví.'),
      toWalletId: positiveInt('Vui lòng chọn ví nhận.').nullable().optional(),
      categoryId: positiveInt('Vui lòng chọn hạng mục.').nullable().optional(),
      note: noteSchema.optional().default(''),
      frequency: z.enum(RECURRENCE_FREQUENCIES, { error: 'Tần suất lặp không hợp lệ.' }),
      startDate: dateSchema,
      endDate: endDateSchema.nullable().optional(),
    },
    { error: INVALID_DATA },
  )
  .superRefine((val, ctx) => {
    if (val.type === 'transfer') {
      if (!val.toWalletId) ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: 'Vui lòng chọn ví nhận.' });
      else if (val.toWalletId === val.walletId) ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: 'Ví nhận phải khác ví chuyển.' });
      if (val.categoryId !== undefined && val.categoryId !== null) ctx.addIssue({ code: 'custom', path: ['categoryId'], message: INVALID_DATA });
    } else {
      if (!val.categoryId) ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Vui lòng chọn hạng mục.' });
      if (val.toWalletId !== undefined && val.toWalletId !== null) ctx.addIssue({ code: 'custom', path: ['toWalletId'], message: INVALID_DATA });
    }
    if (val.endDate && val.endDate < val.startDate) {
      ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Ngày kết thúc phải sau ngày bắt đầu.' });
    }
  });

export const updateRecurringSchema = z.object(
  {
    type: z.enum(TRANSACTION_TYPES, { error: 'Loại giao dịch không hợp lệ.' }).optional(),
    amount: positiveMoneySchema('Số tiền').optional(),
    walletId: positiveInt('Vui lòng chọn ví.').optional(),
    toWalletId: positiveInt('Vui lòng chọn ví nhận.').nullable().optional(),
    categoryId: positiveInt('Vui lòng chọn hạng mục.').nullable().optional(),
    note: noteSchema.optional(),
    frequency: z.enum(RECURRENCE_FREQUENCIES, { error: 'Tần suất lặp không hợp lệ.' }).optional(),
    startDate: dateSchema.optional(),
    endDate: endDateSchema.nullable().optional(),
    paused: z.boolean({ error: INVALID_DATA }).optional(),
  },
  { error: INVALID_DATA },
);

export type CreateRecurringInput = z.output<typeof createRecurringSchema>;
export type UpdateRecurringInput = z.output<typeof updateRecurringSchema>;
