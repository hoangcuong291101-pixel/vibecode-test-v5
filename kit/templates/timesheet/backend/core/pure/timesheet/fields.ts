// Field pieces reused by the feature schemas. Messages follow the sketch and features/money-vnd.md.
import { z } from 'zod';
import { isDate, isTime } from "./dates";
import { MAX_MONEY } from "./format";
import { INVALID_DATA } from '../utils/errors';

export { INVALID_DATA };
const length = (text: string) => [...text].length;

// Required text, trimmed; `max` counted in characters (emoji = 1).
export const requiredText = (empty: string, max: number, tooLong: string) =>
  z.string({ error: empty }).trim().min(1, empty).refine(text => length(text) <= max, tooLong);
export const optionalText = (max: number, tooLong: string) =>
  z.string({ error: INVALID_DATA }).trim().refine(text => length(text) <= max, tooLong);

export const dateField = (message: string) => z.string({ error: message }).refine(isDate, message);
export const optionalDate = (message: string) => z.string({ error: message }).refine(value => value === '' || isDate(value), message);
export const timeField = (message: string) => z.string({ error: message }).refine(isTime, message);
export const optionalTime = (message: string) => z.string({ error: message }).refine(value => value === '' || isTime(value), message);

// Money amount in whole đồng (features/money-vnd.md): an empty form field arrives as undefined.
export const moneyField = (label: string, { allowZero = false } = {}) =>
  z.number({ error: issue => (issue.input === undefined ? `Vui lòng nhập ${label.toLowerCase()}.` : `${label} không hợp lệ.`) })
    .refine(Number.isSafeInteger, `${label} không hợp lệ.`)
    .refine(value => (allowZero ? value >= 0 : value > 0), allowZero ? `${label} không hợp lệ.` : `${label} phải lớn hơn 0.`)
    .refine(value => value <= MAX_MONEY, `${label} tối đa 999.999.999.999 đ.`);

// Whole number in a range with one sentence for every failure (settings fields).
export const intIn = (min: number, max: number, message: string) =>
  z.number({ error: message }).int(message).min(min, message).max(max, message);
export const numberIn = (min: number, max: number, message: string) =>
  z.number({ error: message }).refine(Number.isFinite, message).refine(value => value >= min && value <= max, message);

export const idField = z.number({ error: INVALID_DATA }).int(INVALID_DATA).positive(INVALID_DATA);
export const scheduleTypeField = z.enum(['fixed', 'shift'], { error: INVALID_DATA });
export const payKindField = z.enum(['hourly', 'monthly'], { error: INVALID_DATA });
export const object = <T extends z.ZodRawShape>(shape: T) => z.object(shape, { error: INVALID_DATA });
