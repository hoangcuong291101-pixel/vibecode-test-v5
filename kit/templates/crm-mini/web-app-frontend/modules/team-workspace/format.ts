import { ApiError } from '../../core/api/client';
import { formatVietnamDate } from '../../core/helpers/dates';

export function formatJoined(iso: string): string {
  return formatVietnamDate(iso);
}

export function errorMessage(caught: unknown): string {
  return caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.';
}
