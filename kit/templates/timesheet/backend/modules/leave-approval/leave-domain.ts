// Leave days and paid leave balance.
import type { Leave, World } from '../../core/pure/timesheet/types';
import { workDaysIn } from '../../core/pure/timesheet/schedule';

const employeeOf = (world: World, id: number) => world.employees.find(row => row.id === id);
export const leaveDays = (world: World, leave: Pick<Leave, 'employee' | 'start' | 'end'>): number =>
  workDaysIn(world, employeeOf(world, leave.employee), leave.start, leave.end);

// Paid leave days left this year (requests starting in the current year).
export function leaveLeft(world: World, employeeId: number, exceptId?: number): number {
  const year = world.today.slice(0, 4);
  return world.settings.leave.paidDays - world.leaves
    .filter(row => row.employee === employeeId && row.status === 'paid' && row.start.startsWith(year) && row.id !== exceptId)
    .reduce((sum, row) => sum + leaveDays(world, row), 0);
}
export const leaveUsed = (world: World, employeeId: number): number => {
  const year = world.today.slice(0, 4);
  return world.leaves.filter(row => row.employee === employeeId && (row.status === 'paid' || row.status === 'unpaid') && row.start.startsWith(year))
    .reduce((sum, row) => sum + leaveDays(world, row), 0);
};
