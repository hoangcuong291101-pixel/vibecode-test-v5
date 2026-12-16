// One time entry and a person's period totals (SPEC "Tính công và lương").
import { datesBetween, dtMin, toMin } from "./dates";
import type { Employee, Entry, World } from "./types";
import { computedUpto, effective, hasWork, holidayOn, leaveOn, periodRange, planned, windowOf } from "./schedule";

const overlap = (a1: number, a2: number, b1: number, b2: number) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

export type Analysis = { open: boolean; worked: number; regular: number; ot: number; holiday: number; late: number };

export function analyze(world: World, entry: Pick<Entry, 'date' | 'inAt' | 'outAt'>, emp: Employee): Analysis {
  const plan = planned(world, emp, entry.date);
  const win = windowOf(plan, entry.date);
  const set = world.settings;
  const lateRaw = win ? Math.max(0, dtMin(entry.inAt) - win[0]) : 0;
  const late = lateRaw > set.late.grace ? lateRaw : 0;
  if (!entry.outAt) return { open: true, worked: 0, regular: 0, ot: 0, holiday: 0, late };
  const i = dtMin(entry.inAt);
  const o = dtMin(entry.outAt);
  const rest = plan?.kind === 'fixed' && plan.breakStart
    ? overlap(i, o, dtMin(entry.date + 'T' + plan.breakStart), dtMin(entry.date + 'T' + plan.breakEnd)) : 0;
  const worked = o - i - rest;
  if (emp.scheduleType === 'fixed' && holidayOn(world.holidays, entry.date)) return { open: false, worked, regular: 0, ot: 0, holiday: worked, late: 0 };
  const inside = win ? Math.max(0, overlap(i, o, win[0], win[1]) - rest) : 0;
  const extra = worked - inside;
  const ot = set.overtime.enabled && extra >= set.overtime.minMinutes ? extra : 0;
  return { open: false, worked, regular: worked - ot, ot, holiday: 0, late };
}

export type PersonPeriod = {
  workDays: number; plannedWorked: number; regular: number; ot: number; holiday: number; lates: number; missing: number;
  paidLeave: number; unpaidLeave: number; paidHoliday: number; absent: number; standard: number; dailyMin: number;
  paidLeaveMin: number; regularPay: number;
};

// Totals of one person for a period, counted up to yesterday (or the period end).
export function personPeriod(world: World, emp: Employee, key: string): PersonPeriod {
  const set = world.settings.period;
  const [start, end] = periodRange(key, set);
  const upto = computedUpto(key, set, world.today);
  const all = datesBetween(start, end);
  const entries = world.entries.filter(row => row.employee === emp.id && row.date >= start && row.date <= upto);
  const sum: PersonPeriod = { workDays: 0, plannedWorked: 0, regular: 0, ot: 0, holiday: 0, lates: 0, missing: 0, paidLeave: 0, unpaidLeave: 0,
    paidHoliday: 0, absent: 0, standard: 0, dailyMin: 0, paidLeaveMin: 0, regularPay: 0 };
  let scheduledMinutes = 0;
  for (const date of all) {
    const plan = planned(world, emp, date);
    if (hasWork(plan)) {
      sum.standard++;
      const win = windowOf(plan, date)!;
      scheduledMinutes += win[1] - win[0] - (plan.kind === 'fixed' && plan.breakStart ? toMin(plan.breakEnd) - toMin(plan.breakStart) : 0);
    } else if (plan?.kind === 'holiday' && plan.paid) sum.standard++;
  }
  sum.dailyMin = sum.standard ? scheduledMinutes / sum.standard : 480;
  for (const date of all.filter(d => d <= upto)) {
    const plan = planned(world, emp, date);
    const leave = hasWork(plan) ? leaveOn(world.leaves, emp.id, date) : undefined;
    const dayRows = entries.filter(row => row.date === date);
    if (plan?.kind === 'holiday' && plan.paid) sum.paidHoliday++;
    if (leave) {
      if (leave.status === 'paid') {
        sum.paidLeave++;
        const win = windowOf(plan, date)!;
        sum.paidLeaveMin += win[1] - win[0];
      } else sum.unpaidLeave++;
    } else if (hasWork(plan) && !dayRows.length && date < world.today) sum.absent++;
    for (const row of dayRows) {
      const a = analyze(world, row, emp);
      if (a.open) { sum.missing++; continue; }
      const rate = effective(emp.rates, date);
      sum.regular += a.regular; sum.ot += a.ot; sum.holiday += a.holiday;
      if (a.late) sum.lates++;
      if (rate?.kind === 'hourly') sum.regularPay += (a.regular * rate.amount) / 60;
    }
    if (dayRows.some(row => row.outAt)) {
      sum.workDays++;
      if (hasWork(plan)) sum.plannedWorked++;
    }
  }
  return sum;
}
