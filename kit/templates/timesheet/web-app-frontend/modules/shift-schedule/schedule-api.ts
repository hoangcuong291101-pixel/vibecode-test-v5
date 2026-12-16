import type { ActiveTemplate, ScheduleType } from 'backend/contract';
import type { Scheduled as Plan } from 'backend/contract';
import { request } from '../../core/api/client';

export type Att = { inAt: string; outAt: string | null; late: number };
export type ScheduleDay = {
  date: string; editable: boolean; holiday: { name: string; paid: boolean } | null;
  hours: { start: string; end: string; breakStart: string; breakEnd: string; custom: boolean } | null; baseHours: { start: string; end: string } | null;
  working: number[]; extra: number[]; off: { id: number; leave: 'paid' | 'unpaid' }[]; pending: number[];
  groups: { template: ActiveTemplate; people: number[]; count: number }[];
  att: Record<string, Att>;
  mine: Plan | null; myLeaves: { status: string; reason: string }[]; canLeave: boolean;
};
export type ScheduleView = { type: ScheduleType; types: Record<ScheduleType, boolean>; people: { id: number; fullName: string }[]; legend: ActiveTemplate[]; days: ScheduleDay[] };

export const scheduleQuery = (type: string, from: string, to: string) => `/schedule?type=${type}&from=${from}&to=${to}`;
export const saveDayHours = (date: string, body: unknown) => request<{ ok: true }>('PUT', '/schedule/day-hours/' + date, body);
export const resetDayHours = (date: string) => request<{ ok: true }>('DELETE', '/schedule/day-hours/' + date);
export const changeRoster = (date: string, action: 'add' | 'remove', templateId: number, employeeId: number | undefined) =>
  request<{ ok: true }>('POST', `/schedule/roster/${date}/${action}`, { templateId, employeeId });
