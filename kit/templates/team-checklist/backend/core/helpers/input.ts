import type { z } from 'zod';
import { BusinessError } from '../errors';

import { INVALID_DATA } from '../pure/utils/errors';

export { INVALID_DATA };

export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw new BusinessError(400, result.error.issues[0]?.message ?? INVALID_DATA);
  return result.data;
}
