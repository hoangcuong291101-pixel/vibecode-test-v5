export type NavItem = {
  path: string;
  label: string;
};

// The HR sidebar (layouts/SidebarContent.tsx) shows these items, filtered by role.
export const navItems: NavItem[] = [
  { path: '/', label: 'Tổng quan' },
  { path: '/jobs', label: 'Tin tuyển dụng' },
  { path: '/pipeline', label: 'Theo dõi ứng viên' },
  { path: '/interviews', label: 'Lịch phỏng vấn' },
  { path: '/people', label: 'Nhân sự' },
  { path: '/settings', label: 'Cài đặt' },
];
