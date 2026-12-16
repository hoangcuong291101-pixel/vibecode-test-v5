import { expect, it } from 'vitest';
import { send, uniqueName } from '../../../core/tests/support/hr-helpers';

it('R2 returns 404 for download and deletion of an absent document', async () => {
  const user = uniqueName('doc');
  expect((await send(user, 'GET', '/api/documents/999999')).status).toBe(404);
  expect((await send(user, 'DELETE', '/api/documents/999999')).status).toBe(404);
});
