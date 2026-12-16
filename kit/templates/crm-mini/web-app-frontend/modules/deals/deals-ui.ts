import type { StageKind } from 'backend/contract';
import type { Role } from '../../core/api/types';

export const canEditDeal = (role: Role, currentUserId: number, ownerId: number): boolean =>
  role === 'owner' || role === 'manager' || currentUserId === ownerId;

export const canChangeDealOwner = (role: Role): boolean => role === 'owner' || role === 'manager';

export const canManagePipeline = (role: Role): boolean => role === 'owner' || role === 'manager';

export const canEditComment = (role: Role, currentUserId: number, authorId: number): boolean =>
  role === 'owner' || role === 'manager' || currentUserId === authorId;

/** Parse gõ tắt tiền VND: "15tr" -> 15_000_000, "500k" -> 500_000, "1.2tỷ" -> 1_200_000_000. */
export function parseVndShortcut(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase().replace(/[\s,_]/g, '');
  if (!cleaned) return 0;
  const match = cleaned.match(/^(\d+(?:\.\d+)?)(k|ng|tr|trieu|triệu|ty|tỷ|d|đ)?$/);
  if (!match) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num) || num < 0) return null;
  const unit = match[2] ?? '';
  const multiplier =
    unit === 'k' || unit === 'ng'
      ? 1_000
      : unit === 'tr' || unit === 'trieu' || unit === 'triệu'
        ? 1_000_000
        : unit === 'ty' || unit === 'tỷ'
          ? 1_000_000_000
          : 1;
  return Math.round(num * multiplier);
}

export function formatVnd(value: number): string {
  return `${Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} đ`;
}

export type OptimisticDealItem = {
  id: number;
  title: string;
  value: number;
  stageId: number;
  position: number;
};

export type OptimisticColumn<T extends OptimisticDealItem = OptimisticDealItem> = {
  id: number;
  name: string;
  kind: StageKind;
  position: number;
  count: number;
  totalValue: number;
  deals: T[];
};

export function moveDealOptimistic<T extends OptimisticDealItem>(
  columns: OptimisticColumn<T>[],
  dealId: number,
  targetStageId: number,
  targetPosition: number,
): OptimisticColumn<T>[] {
  let moving: T | null = null;
  const stripped = columns.map((col) => {
    const idx = col.deals.findIndex((d) => d.id === dealId);
    if (idx === -1) return col;
    moving = { ...col.deals[idx], stageId: targetStageId };
    const nextDeals = col.deals.filter((d) => d.id !== dealId);
    return {
      ...col,
      deals: nextDeals,
      count: nextDeals.length,
      totalValue: nextDeals.reduce((sum, d) => sum + d.value, 0),
    };
  });

  if (!moving) return columns;
  const movedDeal = moving;
  return stripped.map((col) => {
    if (col.id !== targetStageId) return col;
    const nextDeals = [...col.deals];
    const pos = Math.max(0, Math.min(targetPosition, nextDeals.length));
    nextDeals.splice(pos, 0, movedDeal);
    const reindexed = nextDeals.map((d, i) => ({ ...d, position: i }));
    return {
      ...col,
      deals: reindexed,
      count: reindexed.length,
      totalValue: reindexed.reduce((sum, d) => sum + d.value, 0),
    };
  });
}
