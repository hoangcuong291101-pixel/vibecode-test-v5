import { describe, expect, it } from 'vitest';
import { PERMISSION_ROWS, roleLabel } from '../workspace/roles';

describe('FE workspace roles', () => {
  it('formats Vietnamese role labels', () => {
    expect(roleLabel('owner')).toBe('Chủ cửa hàng');
    expect(roleLabel('member')).toBe('Nhân viên');
  });

  it('lists all 17 permission rows with non-empty owner & member values', () => {
    expect(PERMISSION_ROWS).toHaveLength(17);
    for (const row of PERMISSION_ROWS) {
      expect(row.label.length).toBeGreaterThan(0);
      expect(row.owner.length).toBeGreaterThan(0);
      expect(row.member.length).toBeGreaterThan(0);
    }
  });
});
