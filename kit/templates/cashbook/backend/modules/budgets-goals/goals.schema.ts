import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveMoneySchema, WALLET_COLORS } from '../../core/pure/money';

export const GOAL_ICONS = [
  'bike', 'car', 'house', 'plane', 'graduation-cap', 'heart',
  'gift', 'smartphone', 'laptop', 'baby', 'shield', 'piggy-bank',
] as const;

export type GoalIcon = (typeof GOAL_ICONS)[number];

const goalName = z
  .string({ error: 'Tên mục tiêu không được để trống.' })
  .trim()
  .min(1, 'Tên mục tiêu không được để trống.')
  .refine((v) => lengthOf(v) <= 50, 'Tên mục tiêu tối đa 50 ký tự.');

const dateSchema = z
  .string({ error: 'Ngày không hợp lệ.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ.');

export const createGoalSchema = z.object(
  {
    name: goalName,
    targetAmount: positiveMoneySchema('Số tiền cần'),
    targetDate: dateSchema.nullable().optional(),
    color: z.enum(WALLET_COLORS, { error: 'Màu không hợp lệ.' }),
    icon: z.enum(GOAL_ICONS, { error: 'Biểu tượng không hợp lệ.' }),
  },
  { error: INVALID_DATA },
);

export const updateGoalSchema = z.object(
  {
    name: goalName.optional(),
    targetAmount: positiveMoneySchema('Số tiền cần').optional(),
    targetDate: dateSchema.nullable().optional(),
    color: z.enum(WALLET_COLORS, { error: 'Màu không hợp lệ.' }).optional(),
    icon: z.enum(GOAL_ICONS, { error: 'Biểu tượng không hợp lệ.' }).optional(),
    archived: z.boolean({ error: INVALID_DATA }).optional(),
  },
  { error: INVALID_DATA },
);

export const goalMoneySchema = z.object(
  {
    amount: positiveMoneySchema('Số tiền'),
    walletId: z.number({ error: 'Vui lòng chọn ví.' }).int('Vui lòng chọn ví.').positive('Vui lòng chọn ví.'),
    date: dateSchema.optional(),
    note: z.string({ error: INVALID_DATA }).trim().refine((v) => lengthOf(v) <= 200, 'Ghi chú tối đa 200 ký tự.').optional().default(''),
  },
  { error: INVALID_DATA },
);

export type CreateGoalInput = z.output<typeof createGoalSchema>;
export type UpdateGoalInput = z.output<typeof updateGoalSchema>;
export type GoalMoneyInput = z.output<typeof goalMoneySchema>;
