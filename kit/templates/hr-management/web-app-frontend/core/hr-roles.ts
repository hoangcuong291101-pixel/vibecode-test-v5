export type Role = 'owner' | 'admin' | 'recruiter' | 'interviewer';

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Quản trị (chủ)',
  admin: 'Quản trị',
  recruiter: 'Tuyển dụng',
  interviewer: 'Người phỏng vấn',
};

export function isAdminRole(role?: Role | null): boolean {
  return role === 'owner' || role === 'admin';
}

export function isRecruiterOrAdmin(role?: Role | null): boolean {
  return role === 'owner' || role === 'admin' || role === 'recruiter';
}
