// Shop time (Asia/Ho_Chi_Minh) as 'YYYY-MM-DDTHH:mm'. APP_NOW can fix the day or the whole stamp (demo data, tests).
import { isDate, isStamp } from '../pure/timesheet/dates';
import type { Bindings } from '../timesheet-types';

const ZONE = 'Asia/Ho_Chi_Minh';

export function realNow(date = new Date()): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function nowFor(env: Bindings, override?: string | null): string {
  if (env.TEST_MODE === '1' && override && isStamp(override)) return override;
  const fixed = env.APP_NOW?.trim();
  if (fixed && isStamp(fixed)) return fixed;
  const real = realNow();
  if (fixed && isDate(fixed)) return fixed + real.slice(10);
  return real;
}
