import { it } from 'vitest';
declare function request(m: string, p: string): void;

it('R1 creates a note', () => {
  request('POST', '/api/notes');
});

it('R2 gets note detail', () => {
  request('GET', '/api/notes/42');
});
