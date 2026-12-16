import type { PayItem } from 'backend/contract';
import type { Scheduled } from 'backend/contract';
import type { ScheduleType } from 'backend/contract';
import { request } from '../../core/api/client';

export type PeriodInfo = {
  key: string; label: string; start: string; end: string; attClose: string; payClose: string; state: 'future' | 'running' | 'closing' | 'review' | 'locked';
  upto: string; attendanceEditable: boolean; payrollReady: boolean; payrollEditable: boolean; openReports: number;
};
export type ReportRow = { id: number; employeeId: number; fullName: string; kind: 'attendance' | 'payroll'; period: string; date: string; message: string; status: 'open' | 'resolved'; reply: string };
export type AttendanceRow = {
  id: number; fullName: string; scheduleType: ScheduleType; workDays: number; regular: number; ot: number; holiday: number; lates: number; missing: number;
  paidLeave: number; unpaidLeave: number; absent: number;
};
export type AttendanceView = { period: PeriodInfo; rows: AttendanceRow[]; reports: ReportRow[] };
export type DayRow = {
  date: string; plan: Scheduled | null; entry: { inAt: string; outAt: string | null; source: string } | null; worked: number | null;
  open: boolean; late: number; ot: number; holiday: number; absent: boolean;
};
export type DaysView = { period: PeriodInfo; person: { id: number; fullName: string; startDate: string }; summary: { workDays: number; regular: number; ot: number; lates: number }; days: DayRow[] };
export type PayRow = { employee: number; name: string; kind: 'hourly' | 'monthly'; base: number; baseNote: string; items: PayItem[]; net: number };
export type PayrollView = { period: PeriodInfo; lines: PayRow[]; reports: ReportRow[] };

const itemPath = (key: string, emp: number, item?: string) => `/records/${key}/payroll/${emp}/items` + (item ? '/' + encodeURIComponent(item) : '');
export const addPayItem = (key: string, emp: number, body: unknown) => request<{ line: PayRow }>('POST', itemPath(key, emp), body);
export const editPayItem = (key: string, emp: number, item: string, body: unknown) => request<{ line: PayRow }>('PATCH', itemPath(key, emp, item), body);
export const removePayItem = (key: string, emp: number, item: string) => request<{ line: PayRow }>('DELETE', itemPath(key, emp, item));
export const sendReport = (key: string, body: unknown) => request<{ item: ReportRow }>('POST', `/records/${key}/reports`, body);
export const resolveReport = (id: number, reply: string) => request<{ item: ReportRow }>('POST', `/reports/${id}/resolve`, { reply });
