// Payslip calculation and period people list.
import { vnDate } from '../../core/pure/timesheet/dates';
import { fmtH, money, numText } from '../../core/pure/timesheet/format';
import type { Employee, PayEdits, PayKind, RuleVersion, World } from '../../core/pure/timesheet/types';
import { effective, periodRange, ruleOn } from '../../core/pure/timesheet/schedule';
import { personPeriod } from '../../core/pure/timesheet/attendance-calc';

export type PayItem = { key: string; name: string; note: string; amount: number; edited?: boolean; manual?: boolean };
export type PayLine = { employee: number; name: string; kind: PayKind; base: number; baseNote: string; items: PayItem[] };

export function ruleAmount(rule: Pick<RuleVersion, 'unit' | 'value' | 'direction'>, base: number, workDays: number): number {
  const value = rule.unit === 'percent' ? Math.round((base * rule.value) / 100) : rule.unit === 'perDay' ? rule.value * workDays : rule.value;
  return (rule.direction === 'add' ? 1 : -1) * value;
}
export const ruleValueText = (rule: Pick<RuleVersion, 'unit' | 'value'>): string =>
  rule.unit === 'percent' ? numText(rule.value) + '% lương cơ bản' : money(rule.value) + (rule.unit === 'perDay' ? '/ngày công' : '/tháng');
export const ruleApplies = (scope: RuleVersion['scope'], emp: Employee): boolean =>
  scope === 'all' || scope === emp.id || scope === emp.scheduleType;

// Payslip computed from settings, before any admin change.
export function computePayLine(world: World, emp: Employee, key: string): PayLine | null {
  const set = world.settings;
  const [start, end] = periodRange(key, set.period);
  const rate = effective(emp.rates, end);
  if (!rate) return null;
  const p = personPeriod(world, emp, key);
  let base: number;
  let baseNote: string;
  let hourly: number;
  if (rate.kind === 'monthly') {
    const paidDays = p.plannedWorked + p.paidLeave + p.paidHoliday;
    base = p.standard ? Math.round((rate.amount * Math.min(paidDays, p.standard)) / p.standard) : 0;
    baseNote = paidDays + '/' + p.standard + ' ngày công · ' + money(rate.amount) + '/tháng';
    hourly = p.standard ? rate.amount / p.standard / (p.dailyMin / 60) : 0;
  } else {
    hourly = rate.amount;
    base = Math.round(p.regularPay + (p.paidLeaveMin * rate.amount) / 60);
    baseNote = fmtH(p.regular) + ' giờ × ' + money(rate.amount) + (p.paidLeave ? ' + ' + p.paidLeave + ' ngày phép' : '');
  }
  const items: PayItem[] = [];
  const ot = set.overtime;
  if (p.ot && ot.enabled) {
    items.push({ key: 'ot', name: 'Tăng ca', note: fmtH(p.ot) + ' giờ × ' + (ot.mode === 'multiplier' ? numText(ot.weekday) + ' lương giờ' : money(ot.amount)),
      amount: Math.round((p.ot / 60) * (ot.mode === 'multiplier' ? hourly * ot.weekday : ot.amount)) });
  }
  if (p.holiday) {
    items.push({ key: 'holiday', name: 'Làm ngày lễ', note: fmtH(p.holiday) + ' giờ × ' + numText(ot.holiday) + ' lương giờ',
      amount: Math.round((p.holiday / 60) * hourly * ot.holiday) });
  }
  if (p.lates && set.late.penalty) items.push({ key: 'late', name: 'Phạt đi muộn', note: p.lates + ' lần × ' + money(set.late.amount), amount: -p.lates * set.late.amount });
  for (const raw of world.rules) {
    const rule = ruleOn(raw, end);
    if (!rule || !ruleApplies(rule.scope, emp)) continue;
    items.push({ key: 'rule:' + raw.id, name: rule.name, note: rule.unit === 'perDay' ? p.workDays + ' ngày × ' + money(rule.value) : ruleValueText(rule),
      amount: ruleAmount(rule, base, p.workDays) });
  }
  for (const adv of world.advances) {
    if (adv.employee === emp.id && adv.status === 'approved' && adv.date >= start && adv.date <= end) {
      items.push({ key: 'adv:' + adv.id, name: 'Tạm ứng', note: vnDate(adv.date), amount: -adv.amount });
    }
  }
  return { employee: emp.id, name: emp.fullName, kind: rate.kind, base, baseNote, items };
}

// Applies the admin's edits (changed, removed and extra items) to a computed payslip.
export function applyEdits(line: PayLine, edits: PayEdits[number] | undefined): PayLine {
  if (!edits) return line;
  const items = line.items
    .map(item => { const over = edits.over[item.key]; return over ? (over.removed ? null : { ...item, amount: over.amount, note: over.note, edited: true }) : item; })
    .filter((item): item is PayItem => item !== null)
    .concat(edits.manual.map(item => ({ key: 'm:' + item.id, name: item.name, note: item.note, amount: item.amount, manual: true })));
  return { ...line, items };
}
export const netPay = (line: PayLine): number => line.base + line.items.reduce((sum, item) => sum + item.amount, 0);
export const isExtraItem = (item: PayItem): boolean => item.key === 'ot' || item.key === 'holiday';

// Who appears in a period: started by its end and either active or with entries in it.
export const periodPeople = (world: World, key: string): Employee[] => {
  const [start, end] = periodRange(key, world.settings.period);
  return world.employees.filter(emp => emp.startDate <= end &&
    (emp.active || world.entries.some(row => row.employee === emp.id && row.date >= start && row.date <= end)));
};
