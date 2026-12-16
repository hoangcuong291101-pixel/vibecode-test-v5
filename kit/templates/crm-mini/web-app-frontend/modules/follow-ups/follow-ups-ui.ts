import type { FollowUpTab } from 'backend/contract';
import type { Role } from '../../core/api/types';

export const canAssignFollowUp = (role: Role): boolean => role === 'owner' || role === 'manager';

export function vnTodayDateString(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

export function isFollowUpOverdue(
  dueDate: string,
  _dueTime: string,
  doneAt: string | null,
  todayStr: string = vnTodayDateString(),
): boolean {
  if (doneAt) return false;
  return dueDate < todayStr;
}

export function getSidebarBadgeCount(counts: Record<FollowUpTab, number>): number {
  return (counts.overdue ?? 0) + (counts.today ?? 0);
}
