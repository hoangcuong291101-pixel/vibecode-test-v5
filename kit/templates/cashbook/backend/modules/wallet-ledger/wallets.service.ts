import { WALLET_COLORS } from '../../core/pure/money';
import type { WalletColor } from '../../core/pure/money';
import type { CreateWalletInput, UpdateWalletInput } from './wallets.schema';
import { BusinessError } from '../../core/errors';
import { normalise } from '../../core/utils/text';
import { currentMonthVn, parseMonth } from './period';
import {
  countUserWallets,
  deleteWalletRow,
  findWalletById,
  findWalletByNameKey,
  findWalletColors,
  hasWalletTransactions,
  insertWallet,
  listWalletsWithBalance,
  updateWalletRow,
} from './wallets.repo';
import type { WalletRecord } from './wallets.repo';

export type WalletDto = {
  id: number;
  name: string;
  kind: WalletRecord['kind'];
  color: WalletColor;
  openingBalance: number;
  balance: number;
  archived: boolean;
  transactionCount: number;
  monthTransactionCount: number;
  createdAt: string;
  updatedAt: string;
};

const toDto = (w: WalletRecord): WalletDto => ({
  id: w.id,
  name: w.name,
  kind: w.kind,
  color: w.color,
  openingBalance: w.openingBalance,
  balance: w.balance,
  archived: w.archived,
  transactionCount: w.transactionCount,
  monthTransactionCount: w.monthTransactionCount,
  createdAt: w.createdAt,
  updatedAt: w.updatedAt,
});

export async function listWallets(
  db: D1Database,
  userId: number,
  includeGoals = false,
): Promise<{ items: WalletDto[]; totalBalance: number; goalsBalance: number }> {
  const { from, to } = parseMonth(currentMonthVn());
  const all = await listWalletsWithBalance(db, userId, from, to);

  let totalBalance = 0;
  let goalsBalance = 0;
  for (const w of all) {
    if (!w.archived) {
      totalBalance += w.balance;
      if (w.kind === 'goal') goalsBalance += w.balance;
    }
  }

  const items = all.filter((w) => includeGoals || w.kind !== 'goal').map(toDto);
  return { items, totalBalance, goalsBalance };
}

export async function createWallet(db: D1Database, userId: number, input: CreateWalletInput): Promise<WalletDto> {
  const cnt = await countUserWallets(db, userId);
  if (cnt >= 50) throw new BusinessError(400, 'Bạn đã có tối đa 50 ví.');

  const nameKey = normalise(input.name).trim();
  const existing = await findWalletByNameKey(db, userId, nameKey);
  if (existing) throw new BusinessError(400, 'Đã có ví tên này.');

  let color = input.color;
  if (!color) {
    const used = new Set(await findWalletColors(db, userId));
    color = WALLET_COLORS.find((c) => !used.has(c)) ?? 'w1';
  }

  const now = new Date().toISOString();
  const id = await insertWallet(db, {
    userId,
    name: input.name,
    nameKey,
    kind: input.kind,
    color,
    openingBalance: input.openingBalance ?? 0,
    now,
  });

  const { from, to } = parseMonth(currentMonthVn());
  const created = await findWalletById(db, userId, id, from, to);
  if (!created) throw new BusinessError(404, 'Không tìm thấy ví này.');
  return toDto(created);
}

export async function updateWallet(
  db: D1Database,
  userId: number,
  id: number,
  input: UpdateWalletInput,
): Promise<WalletDto> {
  const { from, to } = parseMonth(currentMonthVn());
  const current = await findWalletById(db, userId, id, from, to);
  if (!current || current.kind === 'goal') throw new BusinessError(404, 'Không tìm thấy ví này.');

  let nameKey: string | undefined;
  if (input.name !== undefined) {
    nameKey = normalise(input.name).trim();
    const dup = await findWalletByNameKey(db, userId, nameKey);
    if (dup && dup.id !== id) throw new BusinessError(400, 'Đã có ví tên này.');
  }

  await updateWalletRow(db, userId, id, {
    name: input.name,
    nameKey,
    kind: input.kind,
    color: input.color,
    openingBalance: input.openingBalance,
    archived: input.archived,
    now: new Date().toISOString(),
  });

  const updated = await findWalletById(db, userId, id, from, to);
  if (!updated) throw new BusinessError(404, 'Không tìm thấy ví này.');
  return toDto(updated);
}

export async function deleteWallet(db: D1Database, userId: number, id: number): Promise<void> {
  const current = await findWalletById(db, userId, id);
  if (!current || current.kind === 'goal') throw new BusinessError(404, 'Không tìm thấy ví này.');

  if (await hasWalletTransactions(db, userId, id)) {
    throw new BusinessError(400, 'Ví đang có giao dịch, hãy ẩn ví thay vì xoá.');
  }
  await deleteWalletRow(db, userId, id);
}

export { findWalletById, findWalletByNameKey, hasWalletTransactions } from './wallets.repo';
