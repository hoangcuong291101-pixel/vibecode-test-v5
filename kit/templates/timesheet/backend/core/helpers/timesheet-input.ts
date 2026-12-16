import type { z } from 'zod';
import { BusinessError } from '../errors';

import { INVALID_DATA } from '../pure/utils/errors';

export { INVALID_DATA };

export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new BusinessError(400, result.error.issues[0]?.message ?? INVALID_DATA);
  return result.data;
}

// Reads a JSON object body (arrays, strings and numbers are refused) for services that pick the schema themselves.
export async function readObject(req: { json(): Promise<unknown> }): Promise<Record<string, unknown>> {
  const value = await req.json();
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BusinessError(400, INVALID_DATA);
  return value as Record<string, unknown>;
}
