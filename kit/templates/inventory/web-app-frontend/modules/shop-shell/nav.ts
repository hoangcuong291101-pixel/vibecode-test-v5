import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Boxes,
  ClipboardCheck,
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingCart,
  Users,
} from 'lucide-react';

export type NavChild = {
  to: string;
  label: string;
  icon: LucideIcon;
  badgeKey?: 'lowStock' | 'draftCounts';
};

export type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  to?: string;
  ownerOnly?: boolean;
  children?: NavChild[];
};

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, to: '/' },
  {
    id: 'sales-group',
    label: 'Bán hàng',
    icon: ShoppingCart,
    children: [
      { to: '/sales/new', label: 'Bán tại quầy', icon: ShoppingCart },
      { to: '/sales', label: 'Đơn hàng', icon: Receipt },
      { to: '/customers', label: 'Khách hàng', icon: Users },
    ],
  },
  {
    id: 'stock-group',
    label: 'Kho',
    icon: Boxes,
    children: [
      { to: '/stock', label: 'Tồn kho', icon: Boxes, badgeKey: 'lowStock' },
      { to: '/stock/docs', label: 'Phiếu kho', icon: FileSpreadsheet },
      { to: '/stock/counts', label: 'Kiểm kho', icon: ClipboardCheck, badgeKey: 'draftCounts' },
    ],
  },
  {
    id: 'catalog-group',
    label: 'Danh mục',
    icon: Package,
    children: [
      { to: '/products', label: 'Sản phẩm', icon: Package },
      { to: '/catalog', label: 'Danh mục & NCC', icon: FolderTree },
    ],
  },
  { id: 'reports', label: 'Báo cáo', icon: BarChart3, to: '/reports', ownerOnly: true },
];
