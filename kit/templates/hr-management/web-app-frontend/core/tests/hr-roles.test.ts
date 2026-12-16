import { describe, expect, it } from 'vitest';
import { isAdminRole, isRecruiterOrAdmin, ROLE_LABELS } from '../hr-roles';

describe('fe/modules/team-workspace/roles', () => {
  it('checks HR role labels and helpers', () => {
    expect(ROLE_LABELS.owner).toBe('Quản trị (chủ)');
    expect(ROLE_LABELS.recruiter).toBe('Tuyển dụng');
    expect(isAdminRole('owner')).toBe(true);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('recruiter')).toBe(false);
    expect(isRecruiterOrAdmin('recruiter')).toBe(true);
    expect(isRecruiterOrAdmin('interviewer')).toBe(false);
  });
});
