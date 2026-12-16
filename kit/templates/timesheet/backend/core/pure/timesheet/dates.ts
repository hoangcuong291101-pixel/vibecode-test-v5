// Calendar helpers on plain strings: dates are 'YYYY-MM-DD', stamps 'YYYY-MM-DDTHH:mm' (shop time, no zone).
// Ported from sketch/util.js so be and fe compute the same values.
export const pad = (n: number): string => String(n).padStart(2, '0');
const parse = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const format = (d: Date): string => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());

export const addDays = (s: string, n: number): string => {
  const d = parse(s);
  d.setUTCDate(d.getUTCDate() + n);
  return format(d);
};
export const diffDays = (a: string, b: string): number => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
// Monday = 0 ... Sunday = 6.
export const dow = (s: string): number => (parse(s).getUTCDay() + 6) % 7;
export const DOW = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const DOW_LONG = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
export const weekStart = (s: string): string => addDays(s, -dow(s));
export const monthOf = (s: string): string => s.slice(0, 7);
export const daysInMonth = (ym: string): number => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
export const lastDay = (ym: string): string => ym + '-' + pad(daysInMonth(ym));
export const addMonths = (ym: string, n: number): string => {
  let y = +ym.slice(0, 4);
  let m = +ym.slice(5, 7) - 1 + n;
  y += Math.floor(m / 12);
  m = ((m % 12) + 12) % 12;
  return y + '-' + pad(m + 1);
};
export const datesFrom = (start: string, days: number): string[] => Array.from({ length: days }, (_, i) => addDays(start, i));
export const datesBetween = (start: string, end: string): string[] => (end < start ? [] : datesFrom(start, diffDays(start, end) + 1));

export const vnDate = (s: string): string => s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
export const vnShort = (s: string): string => s.slice(8, 10) + '/' + s.slice(5, 7);
export const vnLong = (s: string): string => DOW_LONG[dow(s)] + ', ' + vnDate(s);
export const monthLabel = (ym: string): string => 'Tháng ' + ym.slice(5, 7) + '/' + ym.slice(0, 4);

export const toMin = (t: string): number => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const hhmm = (m: number): string => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
// Minutes since the epoch for a stamp, so stamps can be subtracted.
export const dtMin = (dt: string): number =>
  Date.UTC(+dt.slice(0, 4), +dt.slice(5, 7) - 1, +dt.slice(8, 10), +dt.slice(11, 13), +dt.slice(14, 16)) / 60000;
export const minToDt = (m: number): string => {
  const d = new Date(m * 60000);
  return format(d) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
};
export const dtTime = (dt: string): string => dt.slice(11, 16);
export const dtDate = (dt: string): string => dt.slice(0, 10);

export const isDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && format(parse(s)) === s;
export const isTime = (s: unknown): s is string => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const isStamp = (s: unknown): s is string =>
  typeof s === 'string' && s.length === 16 && s[10] === 'T' && isDate(s.slice(0, 10)) && isTime(s.slice(11));
