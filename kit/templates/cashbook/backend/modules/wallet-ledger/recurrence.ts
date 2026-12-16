import type { RecurrenceFrequency } from './recurring.schema';
import { addDays, daysInMonth } from './period';

function addMonthsClamped(anchorDate: string, monthsToAdd: number): string {
  const [y, m, d] = anchorDate.split('-').map(Number);
  const totalMonths = y * 12 + (m - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const clampedDay = Math.min(d, daysInMonth(targetYear, targetMonth));
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function stepFromAnchor(
  rule: { frequency: RecurrenceFrequency; startDate: string },
  stepIndex: number,
): string {
  if (rule.frequency === 'daily') return addDays(rule.startDate, stepIndex);
  if (rule.frequency === 'weekly') return addDays(rule.startDate, stepIndex * 7);
  return addMonthsClamped(rule.startDate, stepIndex);
}

export function nextOnOrAfter(
  rule: { frequency: RecurrenceFrequency; startDate: string },
  minDate: string,
): string {
  if (minDate <= rule.startDate) return rule.startDate;
  if (rule.frequency === 'daily') return minDate;

  let idx = 0;
  if (rule.frequency === 'weekly') {
    const [y1, m1, d1] = rule.startDate.split('-').map(Number);
    const [y2, m2, d2] = minDate.split('-').map(Number);
    const diffDays = Math.floor((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
    idx = Math.max(0, Math.floor(diffDays / 7));
  } else {
    const [y1, m1] = rule.startDate.split('-').map(Number);
    const [y2, m2] = minDate.split('-').map(Number);
    idx = Math.max(0, (y2 - y1) * 12 + (m2 - m1));
  }

  let cur = stepFromAnchor(rule, idx);
  while (cur < minDate) {
    idx++;
    cur = stepFromAnchor(rule, idx);
  }
  return cur;
}

export function nextAfter(
  rule: { frequency: RecurrenceFrequency; startDate: string },
  date: string,
): string {
  return nextOnOrAfter(rule, addDays(date, 1));
}

export function occurrencesBetween(
  rule: { frequency: RecurrenceFrequency; startDate: string; endDate: string | null },
  from: string,
  to: string,
  maxCount = 60,
): string[] {
  const effectiveTo = rule.endDate && rule.endDate < to ? rule.endDate : to;
  if (from > effectiveTo) return [];

  const result: string[] = [];
  let cur = nextOnOrAfter(rule, from);
  while (cur <= effectiveTo && result.length < maxCount) {
    result.push(cur);
    cur = nextAfter(rule, cur);
  }
  return result;
}
