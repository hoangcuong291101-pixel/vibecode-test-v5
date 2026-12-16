import { describe, expect, it } from 'vitest';
import { MAX_MONEY, nonNegativeMoneySchema, positiveMoneySchema, signedMoneySchema } from '../../../core/pure/money';

function firstError(schema: { safeParse: (v: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }, value: unknown) {
  const res = schema.safeParse(value);
  return res.success ? null : res.error?.issues[0]?.message;
}

describe('money-vnd schemas', () => {
  const pos = positiveMoneySchema('Số tiền');
  const nonNeg = nonNegativeMoneySchema('Số tiền');
  const signed = signedMoneySchema('Số tiền');

  it('accepts boundaries', () => {
    expect(pos.parse(1)).toBe(1);
    expect(pos.parse(MAX_MONEY)).toBe(MAX_MONEY);
    expect(nonNeg.parse(0)).toBe(0);
    expect(signed.parse(-MAX_MONEY)).toBe(-MAX_MONEY);
  });

  it('rejects 0 and negative for positive', () => {
    expect(firstError(pos, 0)).toBe('Số tiền phải lớn hơn 0.');
    expect(firstError(pos, -1)).toBe('Số tiền phải lớn hơn 0.');
  });

  it('rejects negative for non-negative and below min for signed', () => {
    expect(firstError(nonNeg, -1)).toBe('Số tiền không hợp lệ.');
    expect(firstError(signed, -MAX_MONEY - 1)).toBe('Số tiền không hợp lệ.');
  });

  it('rejects over limit', () => {
    expect(firstError(pos, MAX_MONEY + 1)).toBe('Số tiền tối đa 999.999.999.999 đ.');
    expect(firstError(signed, MAX_MONEY + 1)).toBe('Số tiền tối đa 999.999.999.999 đ.');
  });

  it.each(['50000', '50.000', 1500.5, null, Number.NaN])('rejects non-integer %j', (val) => {
    expect(firstError(pos, val)).toBe('Số tiền không hợp lệ.');
  });
});
