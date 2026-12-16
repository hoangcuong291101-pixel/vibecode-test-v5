import { formatVietnamDateTime } from '../../core/helpers/dates';

export function formatNoteTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return formatVietnamDateTime(date);
}
