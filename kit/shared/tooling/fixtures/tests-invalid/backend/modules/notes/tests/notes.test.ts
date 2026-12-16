import { it, expect } from 'vitest';

// @ts-ignore
// @ts-expect-error
/* eslint-disable */
// eslint-disable-next-line no-console
const x: any = 1;

it.skip('R1 skipped test', () => {
  expect(x).toBe(1);
});

it('R2 active test', () => {
  expect(1).toBe(1);
});
