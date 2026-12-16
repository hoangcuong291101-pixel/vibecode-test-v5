export type NavItem = {
  path: string;
  label: string;
};

export const navItems: NavItem[] = [
  { path: '/', label: 'Tổng quan' },
  { path: '/sales/new', label: 'Bán hàng (POS)' },
  { path: '/sales', label: 'Đơn hàng' },
  { path: '/customers', label: 'Khách hàng' },
  { path: '/stock', label: 'Tồn kho' },
  { path: '/products', label: 'Sản phẩm' },
  { path: '/reports', label: 'Báo cáo' },
  { path: '/settings', label: 'Cửa hàng' },
  { path: '/account', label: 'Tài khoản' },
];
