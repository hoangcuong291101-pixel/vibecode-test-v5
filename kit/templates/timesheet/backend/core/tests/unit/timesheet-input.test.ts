import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { BusinessError } from '../../errors';
import { INVALID_DATA, parseInput, readObject } from '../../helpers/timesheet-input';

describe('input helpers', () => {
  const schema = z.object({
    name: z.string().trim().min(1, 'Thiếu tên.'),
    count: z.number().int().min(1, 'Số lượng không hợp lệ.'),
  });

  it('parseInput returns parsed output on valid data', () => {
    expect(parseInput(schema, { name: '  Minh ', count: 3 })).toEqual({ name: 'Minh', count: 3 });
  });

  it('parseInput throws BusinessError(400) with the first issue message on invalid data', () => {
    try {
      parseInput(schema, { name: '', count: 0 });
      expect.unreachable('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(BusinessError);
      expect((err as BusinessError).status).toBe(400);
      expect((err as BusinessError).message).toBe('Thiếu tên.');
    }
  });

  it('readObject returns plain JSON objects', async () => {
    const obj = await readObject({ json: async () => ({ a: 1, b: 'x' }) });
    expect(obj).toEqual({ a: 1, b: 'x' });
  });

  it.each([null, [1, 2], 'text', 42, true])('readObject rejects non-object value %p with 400', async (bad) => {
    try {
      await readObject({ json: async () => bad });
      expect.unreachable('should throw');
    } catch (err) {
      expect(err).toBeInstanceOf(BusinessError);
      expect((err as BusinessError).status).toBe(400);
      expect((err as BusinessError).message).toBe(INVALID_DATA);
    }
  });
});
