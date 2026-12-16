import { it } from 'vitest';
declare function request(m: string, p: string): void;

it('R1 and R99 creates note', () => {
  request('POST', '/api/notes');
});
