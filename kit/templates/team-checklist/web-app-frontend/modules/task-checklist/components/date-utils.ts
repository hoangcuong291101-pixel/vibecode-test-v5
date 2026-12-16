// Date helpers for task rows and sheets. Dates are "yyyy-mm-dd" strings in Vietnam time (specs/PLAN.md "Hợp đồng API").
import { formatVietnamDateTime, formatVietnamToday } from '../../../core/helpers/task-dates';
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const DAY_MS = 86_400_000;

function toMs(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// Today in Vietnam time as "yyyy-mm-dd" (en-CA prints that exact shape).
export function todayDate(): string {
  return formatVietnamToday();
}

export function addDays(date: string, days: number): string {
  return fromMs(toMs(date) + days * DAY_MS);
}

export function diffDays(date: string, today: string = todayDate()): number {
  return Math.round((toMs(date) - toMs(today)) / DAY_MS);
}

export function formatShort(date: string): string {
  const [, month, day] = date.split('-');
  return `${day}/${month}`;
}

export function formatFull(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export type DueTone = 'overdue' | 'today' | 'normal';
export type DueInfo = { text: string; tone: DueTone };

// "Hôm nay", "Ngày mai", "Thứ Sáu" (within a week), "12/12". Open tasks past due read "Quá hạn 3 ngày".
export function dueInfo(dueDate: string, done: boolean, today: string = todayDate()): DueInfo {
  const diff = diffDays(dueDate, today);
  if (done) return { text: formatShort(dueDate), tone: 'normal' };
  if (diff < 0) return { text: `Quá hạn ${-diff} ngày`, tone: 'overdue' };
  if (diff === 0) return { text: 'Hôm nay', tone: 'today' };
  if (diff === 1) return { text: 'Ngày mai', tone: 'normal' };
  if (diff < 7) return { text: WEEKDAYS[new Date(toMs(dueDate)).getUTCDay()], tone: 'normal' };
  return { text: formatShort(dueDate), tone: 'normal' };
}

// "Thứ Tư, ngày 9 tháng 12 năm 2026"
export function todayText(today: string = todayDate()): string {
  const [year, month, day] = today.split('-').map(Number);
  return `${WEEKDAYS[new Date(toMs(today)).getUTCDay()]}, ngày ${day} tháng ${month} năm ${year}`;
}

// "Vừa xong", "5 phút trước", "3 giờ trước", then "09/12/2026 14:30".
export function relativeTime(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`;
  return formatVietnamDateTime(iso);
}
