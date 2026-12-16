import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { signedMoneySchema, WALLET_COLORS } from '../../core/pure/money';


export const WALLET_KINDS = ['cash', 'bank', 'ewallet', 'other'] as const;

export type WalletKind = (typeof WALLET_KINDS)[number] | 'goal';

const walletName = z
  .string({ error: 'Tên ví không được để trống.' })
  .trim()
  .min(1, 'Tên ví không được để trống.')
  .refine((v) => lengthOf(v) <= 50, 'Tên ví tối đa 50 ký tự.');

const walletKind = z.enum(WALLET_KINDS, { error: 'Loại ví không hợp lệ.' });
const walletColor = z.enum(WALLET_COLORS, { error: 'Màu không hợp lệ.' });

export const createWalletSchema = z.object(
  {
    name: walletName,
    kind: walletKind,
    openingBalance: signedMoneySchema('Số dư ban đầu').optional().default(0),
    color: walletColor.optional(),
  },
  { error: INVALID_DATA },
);

export const updateWalletSchema = z.object(
  {
    name: walletName.optional(),
    kind: walletKind.optional(),
    openingBalance: signedMoneySchema('Số dư ban đầu').optional(),
    color: walletColor.optional(),
    archived: z.boolean({ error: INVALID_DATA }).optional(),
  },
  { error: INVALID_DATA },
);

export type CreateWalletInput = z.output<typeof createWalletSchema>;
export type UpdateWalletInput = z.output<typeof updateWalletSchema>;
