import type { CreateRecurringInput, UpdateRecurringInput } from './recurring.schema';
import { BusinessError } from '../../core/errors';
import { normalise } from '../../core/utils/text';
import { addDays, isValidDateStr, todayVn } from './period';
import { validateWalletAndCategory } from './transactions.service';
import { nextAfter, nextOnOrAfter, occurrencesBetween } from './recurrence';
import {
  countUserRecurring,
  deleteRecurringRow,
  findRecurringRowById,
  insertRecurringRow,
  listDueRecurringRows,
  listRecurringRows,
  updateRecurringRow,
} from './recurring.repo';
import type { RecurringRuleRow } from './recurring.repo';

function toRuleDto(r: RecurringRuleRow) {
  const ended = Boolean(r.endDate && r.nextDate > r.endDate);
  const archivedBlocked = Boolean(
    r.walletArchived === 1 || r.toWalletArchived === 1 || r.categoryArchived === 1,
  );
  return {
    id: r.id,
    type: r.type,
    amount: r.amount,
    note: r.note,
    wallet: { id: r.walletId, name: r.walletName },
    toWallet: r.toWalletId && r.toWalletName ? { id: r.toWalletId, name: r.toWalletName } : null,
    category:
      r.categoryId && r.categoryName && r.categoryColor && r.categoryIcon
        ? { id: r.categoryId, name: r.categoryName, color: r.categoryColor, icon: r.categoryIcon }
        : null,
    frequency: r.frequency,
    startDate: r.startDate,
    endDate: r.endDate,
    nextDate: r.nextDate,
    paused: r.paused === 1,
    ended,
    archivedBlocked,
    createdCount: r.createdCount,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export async function generateDue(
  db: D1Database,
  userId: number,
  today = todayVn(),
): Promise<{ created: number; from: string; to: string }> {
  const dueRules = await listDueRecurringRows(db, userId, today);
  let totalCreated = 0;
  let minFrom = today;

  for (const rule of dueRules) {
    if (rule.walletArchived === 1 || rule.toWalletArchived === 1 || rule.categoryArchived === 1) {
      continue;
    }
    const dates = occurrencesBetween(
      { frequency: rule.frequency, startDate: rule.startDate, endDate: rule.endDate },
      rule.nextDate,
      today,
      60,
    );
    if (dates.length === 0) continue;

    if (dates[0] < minFrom) minFrom = dates[0];
    const nextDate = nextAfter({ frequency: rule.frequency, startDate: rule.startDate }, dates[dates.length - 1]);
    const now = new Date().toISOString();
    const searchText = `${normalise(rule.note).trim()} ${normalise(rule.categoryName ?? '').trim()}`.trim();

    // Conditional update first so concurrent runs never insert duplicates
    const upd = await db
      .prepare('UPDATE recurring_rules SET next_date = ?, updated_at = ? WHERE id = ? AND user_id = ? AND next_date = ?')
      .bind(nextDate, now, rule.id, userId, rule.nextDate)
      .run();

    if ((upd.meta.changes ?? 0) === 0) continue;

    const stmts = dates.map((d) =>
      db
        .prepare(
          `INSERT INTO transactions (
             user_id, type, amount, wallet_id, to_wallet_id, category_id, debt_id, recurring_id,
             date, note, search_text, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          userId,
          rule.type,
          rule.amount,
          rule.walletId,
          rule.toWalletId,
          rule.categoryId,
          rule.id,
          d,
          rule.note,
          searchText,
          now,
          now,
        ),
    );
    await db.batch(stmts);
    totalCreated += dates.length;
  }

  return { created: totalCreated, from: minFrom, to: today };
}

export async function listRecurring(db: D1Database, userId: number) {
  const rows = await listRecurringRows(db, userId);
  const items = rows.map(toRuleDto);
  items.sort((a, b) => {
    const rank = (x: ReturnType<typeof toRuleDto>) => (x.ended ? 2 : x.paused ? 1 : 0);
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    return a.nextDate.localeCompare(b.nextDate);
  });
  return { items };
}

export async function createRecurring(db: D1Database, userId: number, input: CreateRecurringInput) {
  const cnt = await countUserRecurring(db, userId);
  if (cnt >= 50) throw new BusinessError(400, 'Bạn đã có tối đa 50 định kỳ.');

  const today = todayVn();
  if (!isValidDateStr(input.startDate) || input.startDate < addDays(today, -365) || input.startDate > addDays(today, 365)) {
    throw new BusinessError(400, 'Ngày bắt đầu không hợp lệ.');
  }
  if (input.endDate && (!isValidDateStr(input.endDate) || input.endDate < input.startDate)) {
    throw new BusinessError(400, 'Ngày kết thúc phải sau ngày bắt đầu.');
  }

  const toWalletId = input.type === 'transfer' ? (input.toWalletId ?? null) : null;
  const categoryId = input.type === 'transfer' ? null : (input.categoryId ?? null);
  await validateWalletAndCategory(db, userId, {
    type: input.type,
    walletId: input.walletId,
    toWalletId,
    categoryId,
  });

  const now = new Date().toISOString();
  const id = await insertRecurringRow(db, {
    userId,
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId,
    categoryId,
    note: input.note ?? '',
    frequency: input.frequency,
    startDate: input.startDate,
    endDate: input.endDate ?? null,
    nextDate: input.startDate,
    now,
  });

  const gen = await generateDue(db, userId, today);
  const row = await findRecurringRowById(db, userId, id);
  if (!row) throw new BusinessError(404, 'Không tìm thấy định kỳ này.');
  return { rule: toRuleDto(row), created: gen.created };
}

export async function updateRecurring(db: D1Database, userId: number, id: number, input: UpdateRecurringInput) {
  const current = await findRecurringRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy định kỳ này.');

  const nextType = input.type ?? current.type;
  const nextWalletId = input.walletId ?? current.walletId;
  const nextToWalletId =
    input.toWalletId !== undefined ? input.toWalletId : (nextType === 'transfer' ? current.toWalletId : null);
  const nextCategoryId =
    input.categoryId !== undefined ? input.categoryId : (nextType === 'transfer' ? null : current.categoryId);
  const nextFreq = input.frequency ?? current.frequency;
  const nextStart = input.startDate ?? current.startDate;
  const nextEnd = input.endDate !== undefined ? input.endDate : current.endDate;
  const nextPaused = input.paused !== undefined ? input.paused : current.paused === 1;

  if (!isValidDateStr(nextStart)) throw new BusinessError(400, 'Ngày bắt đầu không hợp lệ.');
  if (nextEnd && (!isValidDateStr(nextEnd) || nextEnd < nextStart)) {
    throw new BusinessError(400, 'Ngày kết thúc phải sau ngày bắt đầu.');
  }

  await validateWalletAndCategory(db, userId, {
    type: nextType,
    walletId: nextWalletId,
    toWalletId: nextToWalletId,
    categoryId: nextCategoryId,
    prevWalletId: current.walletId,
    prevToWalletId: current.toWalletId,
    prevCategoryId: current.categoryId,
  });

  const today = todayVn();
  let nextDate = current.nextDate;
  // Un-pausing or changing schedule recomputes nextDate >= today without catch-up
  if ((current.paused === 1 && !nextPaused) || input.frequency !== undefined || input.startDate !== undefined) {
    nextDate = nextOnOrAfter({ frequency: nextFreq, startDate: nextStart }, today);
  }

  await updateRecurringRow(db, userId, id, {
    type: nextType,
    amount: input.amount ?? current.amount,
    walletId: nextWalletId,
    toWalletId: nextToWalletId,
    categoryId: nextCategoryId,
    note: input.note ?? current.note,
    frequency: nextFreq,
    startDate: nextStart,
    endDate: nextEnd,
    nextDate,
    paused: nextPaused,
    now: new Date().toISOString(),
  });

  const updated = await findRecurringRowById(db, userId, id);
  if (!updated) throw new BusinessError(404, 'Không tìm thấy định kỳ này.');
  return toRuleDto(updated);
}

export async function deleteRecurring(db: D1Database, userId: number, id: number): Promise<void> {
  const current = await findRecurringRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy định kỳ này.');
  await deleteRecurringRow(db, userId, id);
}
