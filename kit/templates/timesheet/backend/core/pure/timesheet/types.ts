// The data the pure calculations work on. be loads it from D1 (repositories/world.ts); tests build it by hand.
import type { Tint } from './format';

export type ScheduleType = 'fixed' | 'shift';
export type PayKind = 'hourly' | 'monthly';
export type Rate = { date: string; kind: PayKind; amount: number };

export type Employee = {
  id: number;
  fullName: string;
  position: string;
  phone: string;
  birthDate: string;
  startDate: string;
  scheduleType: ScheduleType;
  active: boolean;
  inactiveSince: string | null;
  canEditOwnShifts: boolean;
  rates: Rate[];
  username: string | null;
};

export type TemplateVersion = { date: string; name: string; start: string; end: string; tint: Tint; removed: boolean };
export type ShiftTemplate = { id: number; versions: TemplateVersion[] };
export type ActiveTemplate = { id: number; name: string; start: string; end: string; tint: Tint };

export type RuleUnit = 'money' | 'perDay' | 'percent';
export type RuleScope = 'all' | ScheduleType | number;
export type RuleVersion = {
  date: string; name: string; description: string; direction: 'add' | 'subtract'; unit: RuleUnit; value: number; scope: RuleScope; removed: boolean;
};
export type PayRule = { id: number; versions: RuleVersion[] };

export type FixedHours = { date: string; days: number[]; start: string; end: string; breakStart: string; breakEnd: string };
export type DayHours = { date: string; start: string; end: string };
export type Holiday = { id: number; name: string; start: string; end: string; paid: boolean };
export type StandingShift = { employee: number; date: string; shifts: (number | null)[] };
// date → template id → employee ids. A date listed here no longer follows the weekly patterns.
export type Roster = Record<string, Record<number, number[]>>;

export type LeaveStatus = 'pending' | 'paid' | 'unpaid' | 'rejected' | 'cancelled';
export type Leave = { id: number; employee: number; start: string; end: string; reason: string; status: LeaveStatus; note: string; created: string };
export type AdvanceStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type Advance = { id: number; employee: number; amount: number; reason: string; date: string; status: AdvanceStatus; note: string };
export type EntrySource = 'employee' | 'admin' | 'manual';
export type Entry = { id: number; employee: number; date: string; inAt: string; outAt: string | null; source: EntrySource; reason: string };

export type Settings = {
  types: { fixed: boolean; shift: boolean };
  typeDefaults: { fixed: { kind: PayKind; amount: number }; shift: { kind: PayKind; amount: number } };
  late: { grace: number; penalty: boolean; amount: number };
  overtime: { enabled: boolean; minMinutes: number; mode: 'multiplier' | 'amount'; weekday: number; holiday: number; amount: number };
  leave: { paidDays: number };
  advance: { enabled: boolean; percent: number; perPeriod: number };
  period: { startDay: number; attendanceAfter: number; payrollAfter: number };
  notify: Record<NoticeKind, boolean>;
};
export type NoticeKind = 'clock' | 'late' | 'leave' | 'advance' | 'report' | 'period';
export const NOTICE_KINDS: NoticeKind[] = ['clock', 'late', 'leave', 'advance', 'report', 'period'];

// Admin changes to one payslip while the payroll is under review.
export type PayEdit = { key: string; amount: number; note: string; removed: boolean };
export type ManualItem = { id: number; name: string; amount: number; note: string };
export type PayEdits = Record<number, { over: Record<string, PayEdit>; manual: ManualItem[] }>;

export type World = {
  today: string;
  settings: Settings;
  employees: Employee[];
  templates: ShiftTemplate[];
  rules: PayRule[];
  fixed: FixedHours[];
  dayHours: DayHours[];
  holidays: Holiday[];
  standing: StandingShift[];
  roster: Roster;
  leaves: Leave[];
  advances: Advance[];
  entries: Entry[];
};
