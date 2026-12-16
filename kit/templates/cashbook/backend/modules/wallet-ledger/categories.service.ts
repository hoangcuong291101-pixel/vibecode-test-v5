import type { CategoryColor, CategoryIcon, CategoryKind, CreateCategoryInput, UpdateCategoryInput } from './categories.schema';
import { BusinessError } from '../../core/errors';
import { normalise } from '../../core/utils/text';
import {
  countUserCategories,
  deleteCategoryRow,
  findCategoryById,
  findCategoryByNameKey,
  insertCategory,
  isCategoryUsed,
  listCategoryRows,
  updateCategoryRow,
} from './categories.repo';
import type { CategoryRecord } from './categories.repo';

export type CategoryDto = {
  id: number;
  kind: CategoryKind;
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
  archived: boolean;
  transactionCount: number;
};

const toDto = (c: CategoryRecord): CategoryDto => ({
  id: c.id,
  kind: c.kind,
  name: c.name,
  color: c.color,
  icon: c.icon,
  archived: c.archived,
  transactionCount: c.transactionCount,
});

export async function listCategories(db: D1Database, userId: number, kind?: CategoryKind): Promise<CategoryDto[]> {
  const rows = await listCategoryRows(db, userId, kind);
  return rows.map(toDto);
}

export async function createCategory(db: D1Database, userId: number, input: CreateCategoryInput): Promise<CategoryDto> {
  const cnt = await countUserCategories(db, userId);
  if (cnt >= 100) throw new BusinessError(400, 'Bạn đã có tối đa 100 hạng mục.');

  const nameKey = normalise(input.name).trim();
  const dup = await findCategoryByNameKey(db, userId, input.kind, nameKey);
  if (dup) throw new BusinessError(400, 'Đã có hạng mục tên này.');

  const now = new Date().toISOString();
  const id = await insertCategory(db, {
    userId,
    kind: input.kind,
    name: input.name,
    nameKey,
    color: input.color,
    icon: input.icon,
    now,
  });

  const created = await findCategoryById(db, userId, id);
  if (!created) throw new BusinessError(404, 'Không tìm thấy hạng mục này.');
  return toDto(created);
}

export async function updateCategory(
  db: D1Database,
  userId: number,
  id: number,
  input: UpdateCategoryInput,
  rawBody?: Record<string, unknown>,
): Promise<CategoryDto> {
  const current = await findCategoryById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy hạng mục này.');
  if (rawBody && 'kind' in rawBody && rawBody.kind !== current.kind) {
    throw new BusinessError(400, 'Không đổi được loại hạng mục.');
  }

  let nameKey: string | undefined;
  if (input.name !== undefined) {
    nameKey = normalise(input.name).trim();
    const dup = await findCategoryByNameKey(db, userId, current.kind, nameKey);
    if (dup && dup.id !== id) throw new BusinessError(400, 'Đã có hạng mục tên này.');
  }

  await updateCategoryRow(db, userId, id, {
    name: input.name,
    nameKey,
    color: input.color,
    icon: input.icon,
    archived: input.archived,
    now: new Date().toISOString(),
  });

  // Rebuild search_text if category name changed
  if (input.name !== undefined) {
    const { results } = await db
      .prepare('SELECT id, note FROM transactions WHERE user_id = ? AND category_id = ?')
      .bind(userId, id)
      .all<{ id: number; note: string }>();
    if (results.length > 0) {
      const catNorm = normalise(input.name).trim();
      const stmts = results.map((r) =>
        db
          .prepare('UPDATE transactions SET search_text = ? WHERE id = ? AND user_id = ?')
          .bind(`${normalise(r.note).trim()} ${catNorm}`.trim(), r.id, userId),
      );
      await db.batch(stmts);
    }
  }

  const updated = await findCategoryById(db, userId, id);
  if (!updated) throw new BusinessError(404, 'Không tìm thấy hạng mục này.');
  return toDto(updated);
}

export async function deleteCategory(db: D1Database, userId: number, id: number): Promise<void> {
  const current = await findCategoryById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy hạng mục này.');

  if (await isCategoryUsed(db, userId, id)) {
    throw new BusinessError(400, 'Hạng mục đang được dùng, hãy ẩn thay vì xoá.');
  }
  await deleteCategoryRow(db, userId, id);
}

export { findCategoryById } from './categories.repo';
