export type NavItem = {
  path: string;
  label: string;
};

export const navItems: NavItem[] = [
  { path: '/', label: 'Việc của tôi' },
  { path: '/notes', label: 'Ghi chú' },
  { path: '/notifications', label: 'Thông báo' },
  { path: '/search', label: 'Tìm kiếm' },
  { path: '/account', label: 'Tài khoản' },
];

