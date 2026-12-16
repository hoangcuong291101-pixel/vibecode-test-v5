import { addDaysVn, toVnDate } from '../../core/utils/vn-time';

export type PeriodInfo = {
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  days: number;
  bucket: 'day' | 'month';
  previousLabel: string;
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function resolvePeriod(rawFrom?: string, rawTo?: string): PeriodInfo {
  const today = toVnDate();
  const to = rawTo && YMD_RE.test(rawTo) ? rawTo : today;
  const from = rawFrom && YMD_RE.test(rawFrom) ? rawFrom : addDaysVn(to, -6);

  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const startMs = Date.UTC(fy, fm - 1, fd);
  const endMs = Date.UTC(ty, tm - 1, td);
  const days = Math.max(1, Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1);

  const prevTo = addDaysVn(from, -1);
  const prevFrom = addDaysVn(prevTo, -(days - 1));
  const bucket: 'day' | 'month' = days > 62 ? 'month' : 'day';

  let previousLabel = `so với ${days} ngày trước`;
  if (days === 1) previousLabel = 'so với hôm qua';
  else if (days >= 28 && days <= 31) previousLabel = 'so với tháng trước';

  return { from, to, prevFrom, prevTo, days, bucket, previousLabel };
}
