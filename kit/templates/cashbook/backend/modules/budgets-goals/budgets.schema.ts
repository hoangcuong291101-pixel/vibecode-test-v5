import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { positiveMoneySchema } from '../../core/pure/money';

const monthSchema = z
  .string({ error: 'Tháng không hợp lệ.' })
  .regex(/^\d{4}-\d{2}$/, 'Tháng không hợp lệ.')
  .refine((v) => {
    const [y, m] = v.split('-').map(Number);
    return y >= 2000 && y <= 2099 && m >= 1 && m <= 12;
  }, 'Tháng không hợp lệ.');

export const upsertBudgetSchema = z.object(
  {
    month: monthSchema,
    categoryId: z.number({ error: 'Vui lòng chọn hạng mục.' }).int('Vui lòng chọn hạng mục.').positive('Vui lòng chọn hạng mục.'),
    amount: positiveMoneySchema('Số tiền'),
  },
  { error: INVALID_DATA },
);

export const copyBudgetSchema = z.object(
  {
    month: monthSchema,
  },
  { error: INVALID_DATA },
);

export type UpsertBudgetInput = z.output<typeof upsertBudgetSchema>;
export type CopyBudgetInput = z.output<typeof copyBudgetSchema>;
