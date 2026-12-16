import type { RecurrenceFrequency } from 'backend/contract';
import { formatDateVi } from './period';

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function weekdayOf(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function recurrenceLabel(frequency: RecurrenceFrequency, startDate: string): string {
  if (frequency === 'daily') return 'Hằng ngày';
  if (frequency === 'weekly') return `Hằng tuần, ${weekdayOf(startDate)}`;
  const day = Number(startDate.slice(8, 10));
  return `Hằng tháng, ngày ${day}`;
}

export function recurrenceHint(frequency: RecurrenceFrequency, startDate: string): string {
  const startVi = formatDateVi(startDate);
  if (frequency === 'daily') return `Ghi tự động mỗi ngày, bắt đầu ${startVi}.`;
  if (frequency === 'weekly') return `Ghi tự động mỗi ${weekdayOf(startDate)}, bắt đầu ${startVi}.`;
  const day = Number(startDate.slice(8, 10));
  return `Ghi tự động ngày ${day} hằng tháng, bắt đầu ${startVi}.`;
}
