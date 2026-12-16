import { describe, expect, it } from 'vitest';
import { formatPercent, formatVnd } from '../../../core/utils/format';

describe('reports frontend', () => {
  it('U1: formats VND revenue and percent share for charts', () => {
    expect(formatVnd(150000)).toContain('150.000');
    expect(formatPercent(25)).toBe('25,0%');
  });
});
