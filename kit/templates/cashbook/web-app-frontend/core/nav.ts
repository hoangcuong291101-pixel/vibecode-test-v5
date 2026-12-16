import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeftRight,
  ChartPie,
  Handshake,
  LayoutDashboard,
  PiggyBank,
  Tags,
  Target,
  Wallet,
} from 'lucide-react';

export type NavItem = {
  path: string;
  label: string;
  icon: LucideIcon;
  testId: string;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Tổng quan',
    items: [{ path: '/', label: 'Tổng quan', icon: LayoutDashboard, testId: 'nav-overview' }],
  },
  {
    title: 'Sổ sách',
    items: [
      { path: '/transactions', label: 'Giao dịch', icon: ArrowLeftRight, testId: 'nav-transactions' },
      { path: '/wallets', label: 'Ví', icon: Wallet, testId: 'nav-wallets' },
      { path: '/debts', label: 'Công nợ', icon: Handshake, testId: 'nav-debts' },
    ],
  },
  {
    title: 'Kế hoạch',
    items: [
      { path: '/budgets', label: 'Ngân sách', icon: Target, testId: 'nav-budgets' },
      { path: '/goals', label: 'Mục tiêu', icon: PiggyBank, testId: 'nav-goals' },
      { path: '/reports', label: 'Báo cáo', icon: ChartPie, testId: 'nav-reports' },
    ],
  },
  {
    title: 'Thiết lập',
    items: [{ path: '/categories', label: 'Hạng mục', icon: Tags, testId: 'nav-categories' }],
  },
];
