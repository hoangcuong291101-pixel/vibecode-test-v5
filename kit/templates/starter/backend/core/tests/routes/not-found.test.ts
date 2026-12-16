import { expect, it } from 'vitest';
import { callApiAnonymous } from '../support/helpers';

it('returns the Vietnamese 404 response for an unknown API path', async () => {
  const response = await callApiAnonymous('/api/does-not-exist');
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: 'Không tìm thấy đường dẫn này.' });
});
