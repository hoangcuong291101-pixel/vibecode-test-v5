import type { LeaveStatus } from 'backend/contract';
import { request } from '../../core/api/client';

export type LeaveRow = {
  id: number; employeeId: number; fullName: string; scheduleType: 'fixed' | 'shift'; start: string; end: string; reason: string;
  status: LeaveStatus; note: string; created: string; days: number;
};
export type LeaveView = {
  items: LeaveRow[]; paidDays: number;
  // Employee only: what is left this year, pending requests, days already off this year; left per person for the admin's review sheet.
  left: number; pending: number; used: number; leftByEmployee: Record<string, number>;
};
export const requestLeave = (body: unknown) => request<{ item: LeaveRow }>('POST', '/leave', body);
export const cancelLeave = (id: number) => request<{ item: LeaveRow }>('POST', '/leave/' + id + '/cancel');
export const reviewLeave = (id: number, body: unknown) => request<{ item: LeaveRow }>('POST', '/leave/' + id + '/review', body);
