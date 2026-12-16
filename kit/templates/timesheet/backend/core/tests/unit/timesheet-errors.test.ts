import { expect, it } from 'vitest';
import { BusinessError } from '../../errors';

it('retains the HTTP status and message for a rejected operation', () => {
  const error = new BusinessError(409, 'Kỳ đã chốt.');
  expect(error).toBeInstanceOf(Error);
  expect(error.status).toBe(409);
  expect(error.message).toBe('Kỳ đã chốt.');
});
