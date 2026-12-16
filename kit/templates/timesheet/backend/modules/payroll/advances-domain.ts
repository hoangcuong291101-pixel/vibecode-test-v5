// Salary advance limit calculation.
import type { Employee, World } from '../../core/pure/timesheet/types';
import { periodOf, periodRange } from '../../core/pure/timesheet/schedule';
import { computePayLine } from './pay-domain';

export type AdvanceLimit = { key: string; earned: number; max: number; left: number; countLeft: number };
// Limit = percent of the base pay earned so far this period, minus pending and approved requests, rounded down to 1.000 đ.
export function advanceLimit(world: World, emp: Employee): AdvanceLimit {
  const set = world.settings;
  const key = periodOf(world.today, set.period);
  const [start, end] = periodRange(key, set.period);
  const earned = computePayLine(world, emp, key)?.base ?? 0;
  const used = world.advances.filter(row => row.employee === emp.id && (row.status === 'pending' || row.status === 'approved') && row.date >= start && row.date <= end);
  const max = Math.floor((earned * set.advance.percent) / 100 / 1000) * 1000;
  return { key, earned, max, left: Math.max(0, max - used.reduce((sum, row) => sum + row.amount, 0)), countLeft: Math.max(0, set.advance.perPeriod - used.length) };
}
