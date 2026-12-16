import { describe, expect, it } from 'vitest';
import { roleLabel } from '../../../core/workspace/roles';

describe('shop-shell frontend', () => {
  it('U1: maps shop roles to Vietnamese labels', () => {
    expect(roleLabel('owner')).toBe('Chủ cửa hàng');
    expect(roleLabel('member')).toBe('Nhân viên');
  });
});
