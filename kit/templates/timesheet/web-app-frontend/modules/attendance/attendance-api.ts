import type { Scheduled } from 'backend/contract';
import type { ScheduleType } from 'backend/contract';
import { request } from '../../core/api/client';

export type EntryRow = { id: number; date: string; inAt: string; outAt: string | null; source: 'employee' | 'admin' | 'manual'; reason: string };
export type PersonToday = {
  id: number; fullName: string; position: string; scheduleType: ScheduleType; active: boolean; date: string;
  group: 'waiting' | 'working' | 'done' | 'off'; status: string; plan: Scheduled | null; late: number; entry: EntryRow | null;
  overdue: boolean; absent: boolean; locked: boolean;
};
export type ClockBoard = { people: PersonToday[]; scheduledToday: number; types: Record<ScheduleType, boolean> };
export type ClockMine = {
  me: PersonToday; week: { date: string; plan: Scheduled | null }[];
  period: { key: string; label: string; worked: number; ot: number; upto: string }; leaveLeft: number;
};
export const clockIn = (employeeId?: number) => request<{ late: number }>('POST', '/clock/in', employeeId ? { employeeId } : {});
export const clockOut = (employeeId?: number) => request<{ ot: number }>('POST', '/clock/out', employeeId ? { employeeId } : {});
export const saveTimes = (employeeId: number, date: string, body: unknown) => request<{ ok: true }>('PUT', `/attendance/${employeeId}/${date}`, body);
export const SOURCE_LABEL: Record<EntryRow['source'], string> = { employee: 'Nhân viên', admin: 'Admin', manual: 'Sửa tay' };
