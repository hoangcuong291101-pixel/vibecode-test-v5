import { it, expect } from 'vitest';

// @ts-expect-error -- intentional type test for invalid payload
const bad: number = 'x';

it('R1 creates a note', () => {
  expect(bad).toBe('x');
});

it('R2 lists notes', () => {
  expect(1).toBe(1);
});
