import { BusinessError } from '../../core/errors';
import { todayInVietnam } from '../../core/utils/dates';

export const VN_TZ = 'Asia/Ho_Chi_Minh';

// Vietnam has no daylight saving: a fixed UTC+7 day (shared helper) is the same as the Asia/Ho_Chi_Minh calendar day.
export function todayVn(now = new Date()): string {
  return todayInVietnam(now);
}

export function currentMonthVn(now = new Date()): string {
  return todayVn(now).slice(0, 7);
}

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (y < 2000 || y > 2099 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() + 1 === m && dt.getUTCDate() === d;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromStr: string, toStr: string): number {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function parseMonth(monthStr: string): { month: string; from: string; to: string; label: string } {
  if (!/^\d{4}-\d{2}$/.test(monthStr)) throw new BusinessError(400, 'Tháng không hợp lệ.');
  const [y, m] = monthStr.split('-').map(Number);
  if (y < 2000 || y > 2099 || m < 1 || m > 12) throw new BusinessError(400, 'Tháng không hợp lệ.');
  const lastDay = String(daysInMonth(y, m)).padStart(2, '0');
  return {
    month: monthStr,
    from: `${monthStr}-01`,
    to: `${monthStr}-${lastDay}`,
    label: `Tháng ${m}/${y}`,
  };
}

export function previousMonth(monthStr: string): string {
  const [y, m] = monthStr.split('-').map(Number);
  if (m === 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
}

export function parsePeriod(query: { month?: string; from?: string; to?: string }): {
  mode: 'month' | 'range';
  month?: string;
  from: string;
  to: string;
  label: string;
} {
  if (query.from || query.to) {
    if (!query.from || !query.to || !isValidDateStr(query.from) || !isValidDateStr(query.to) || query.from > query.to) {
      throw new BusinessError(400, 'Khoảng ngày không hợp lệ.');
    }
    if (daysBetween(query.from, query.to) > 365) {
      throw new BusinessError(400, 'Khoảng ngày tối đa 366 ngày.');
    }
    const fmt = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
    return {
      mode: 'range',
      from: query.from,
      to: query.to,
      label: `${fmt(query.from)} – ${fmt(query.to)}`,
    };
  }
  const m = parseMonth(query.month || currentMonthVn());
  return { mode: 'month', month: m.month, from: m.from, to: m.to, label: m.label };
}

export function previousPeriod(period: { mode: 'month' | 'range'; month?: string; from: string; to: string }): {
  from: string;
  to: string;
} {
  if (period.mode === 'month' && period.month) {
    const prev = parseMonth(previousMonth(period.month));
    return { from: prev.from, to: prev.to };
  }
  const span = daysBetween(period.from, period.to) + 1;
  return {
    from: addDays(period.from, -span),
    to: addDays(period.from, -1),
  };
}

export function monthBuckets(endMonthStr: string, count = 6): { month: string; label: string; from: string; to: string }[] {
  const result: { month: string; label: string; from: string; to: string }[] = [];
  let cur = endMonthStr;
  for (let i = 0; i < count; i++) {
    const parsed = parseMonth(cur);
    const m = Number(cur.slice(5, 7));
    result.unshift({ month: cur, label: `T${m}`, from: parsed.from, to: parsed.to });
    cur = previousMonth(cur);
  }
  return result;
}
