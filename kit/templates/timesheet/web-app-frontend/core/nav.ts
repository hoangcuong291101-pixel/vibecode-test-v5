import { Banknote, CalendarDays, Clock, Plane, Settings, Table, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { User } from '../modules/staff-auth/auth-api';

// Menu groups (SPEC O9). The data-test of each link is 'sidebar-<id>'.
export type NavItem = { id: string; path: string; label: string; icon: LucideIcon; adminOnly?: boolean };
export const groups: { name: string; items: NavItem[] }[] = [
  { name: 'Vận hành', items: [
    { id: 'clock', path: '/', label: 'Chấm công', icon: Clock },
    { id: 'schedule', path: '/schedule', label: 'Lịch làm việc', icon: CalendarDays },
    { id: 'leave', path: '/leave', label: 'Đơn xin nghỉ', icon: Plane },
  ] },
  { name: 'Lương', items: [
    { id: 'records', path: '/records', label: 'Công và lương', icon: Table },
    { id: 'advances', path: '/advances', label: 'Ứng lương', icon: Banknote },
  ] },
  { name: 'Quản lý', items: [
    { id: 'people', path: '/people', label: 'Nhân viên', icon: Users, adminOnly: true },
    { id: 'settings', path: '/settings', label: 'Cài đặt', icon: Settings, adminOnly: true },
  ] },
];
// Employees do not see admin pages, nor the schedule when their schedule type is turned off.
export const allowed = (user: User, item: NavItem): boolean =>
  (!item.adminOnly || user.role === 'admin') && (item.id !== 'schedule' || user.scheduleEnabled);
export const visibleGroups = (user: User) =>
  groups.map(group => ({ ...group, items: group.items.filter(item => allowed(user, item)) })).filter(group => group.items.length > 0);
