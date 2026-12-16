import type { ComponentType } from 'react';
import HomeScreen from '../modules/attendance/HomeScreen';
import LeaveScreen from '../modules/leave-approval/LeaveScreen';
import RecordsScreen from '../modules/payroll/RecordsScreen';
import PeopleScreen from '../modules/staff-accounts/PeopleScreen';
import SettingsScreen from '../modules/payroll/SettingsScreen';
import ScheduleScreen from '../modules/shift-schedule/ScheduleScreen';
import AdvancesScreen from '../modules/payroll/AdvancesScreen';

export type ScreenProps = { query: URLSearchParams };
export const SCREENS: Record<string, ComponentType<ScreenProps>> = {
  clock: HomeScreen,
  leave: LeaveScreen,
  records: RecordsScreen,
  advances: AdvancesScreen,
  people: PeopleScreen,
  settings: SettingsScreen,
  schedule: ScheduleScreen,
};
