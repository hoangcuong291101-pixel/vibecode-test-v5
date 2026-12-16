// How a planned day looks (chip text and colour) and how clock times read, as in the sketch.
import type { Scheduled } from 'backend/contract';
import { dtDate, dtTime, vnShort } from 'backend/contract';
import type { Tint } from 'backend/contract';

export function shiftTint(plan: Scheduled | null): Tint {
  if (!plan) return 'slate';
  if (plan.kind === 'shift') return plan.tint;
  if (plan.kind === 'leave') return plan.leave === 'paid' ? 'sky' : 'rose';
  if (plan.kind === 'holiday') return 'teal';
  return 'violet';
}
export const shiftText = (plan: Scheduled | null): string =>
  !plan ? 'Nghỉ' : plan.kind === 'shift' || plan.kind === 'fixed' ? plan.name + ' ' + plan.start + '–' + plan.end : plan.name;
export const shortName = (name: string): string => name.replace(/^Ca /, '');

// "07:58" or "23:10 (08/12)" when the time is on another day than the work day.
export const stampText = (stamp: string, date: string): string => dtTime(stamp) + (dtDate(stamp) === date ? '' : ' (' + vnShort(dtDate(stamp)) + ')');
export const timesText = (entry: { inAt: string; outAt: string | null }, date: string): string =>
  entry.outAt ? stampText(entry.inAt, date) + ' – ' + stampText(entry.outAt, date) : 'Đang làm từ ' + stampText(entry.inAt, date);

export const LEAVE_STATUS: Record<string, string> = { pending: 'Chờ duyệt', paid: 'Nghỉ có lương', unpaid: 'Nghỉ không lương', rejected: 'Từ chối', cancelled: 'Đã huỷ' };
