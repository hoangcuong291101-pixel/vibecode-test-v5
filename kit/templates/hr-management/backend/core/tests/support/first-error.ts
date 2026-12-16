// Shared by the layer-1 schema tests: the first zod message, or null when the value is accepted.
import type { z } from 'zod';

export function firstError(schema: z.ZodType, value: unknown): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? '');
}

export const INVALID = 'Dữ liệu gửi lên không hợp lệ.';
export const UPDATE_EMPTY = 'Không có thông tin nào để cập nhật.';
export const times = (text: string, count: number) => text.repeat(count);
