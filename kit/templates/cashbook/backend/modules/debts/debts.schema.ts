import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveMoneySchema } from '../../core/pure/money';

export const DEBT_KINDS = ['lend', 'borrow'] as const;
export type DebtKind = (typeof DEBT_KINDS)[number];

const dateSchema = z
  .string({ error: 'Ngày không hợp lệ.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ.');

const counterpartySchema = z
  .string({ error: 'Tên người vay / cho vay không được để trống.' })
  .trim()
  .min(1, 'Tên người vay / cho vay không được để trống.')
  .refine((v) => lengthOf(v) <= 80, 'Tên tối đa 80 ký tự.');

const noteSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine((v) => lengthOf(v) <= 200, 'Ghi chú tối đa 200 ký tự.');

export const createDebtSchema = z
  .object(
    {
      kind: z.enum(DEBT_KINDS, { error: 'Loại khoản nợ không hợp lệ.' }),
      counterparty: counterpartySchema,
      principal: positiveMoneySchema('Số tiền'),
      startDate: dateSchema,
      dueDate: dateSchema.nullable().optional(),
      note: noteSchema.optional().default(''),
      walletId: z.number({ error: 'Vui lòng chọn ví.' }).int('Vui lòng chọn ví.').positive('Vui lòng chọn ví.').nullable().optional(),
    },
    { error: INVALID_DATA },
  )
  .superRefine((val, ctx) => {
    if (val.dueDate && val.dueDate < val.startDate) {
      ctx.addIssue({ code: 'custom', path: ['dueDate'], message: 'Hạn trả phải sau ngày bắt đầu.' });
    }
  });

export const updateDebtSchema = z.object(
  {
    counterparty: counterpartySchema.optional(),
    principal: positiveMoneySchema('Số tiền').optional(),
    dueDate: dateSchema.nullable().optional(),
    note: noteSchema.optional(),
  },
  { error: INVALID_DATA },
);

export const createPaymentSchema = z.object(
  {
    amount: positiveMoneySchema('Số tiền'),
    date: dateSchema,
    walletId: z.number({ error: 'Vui lòng chọn ví.' }).int('Vui lòng chọn ví.').positive('Vui lòng chọn ví.'),
    note: noteSchema.optional().default(''),
  },
  { error: INVALID_DATA },
);

export type CreateDebtInput = z.output<typeof createDebtSchema>;
export type UpdateDebtInput = z.output<typeof updateDebtSchema>;
export type CreatePaymentInput = z.output<typeof createPaymentSchema>;
