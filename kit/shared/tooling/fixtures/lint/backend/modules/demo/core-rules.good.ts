// Good: typed with unknown, @ts-expect-error has description, console.error allowed, English identifiers, clean imports.
import { z } from 'zod';

export const DemoSchema = z.object({ id: z.string() });

export function parsePayload(input: unknown): string {
  // @ts-expect-error -- legacy bridge returns stringified id
  const id: string = input;
  if (!id) {
    console.error('Missing id');
  }
  const itemCount = 1;
  return `${id}-${itemCount}`;
}
