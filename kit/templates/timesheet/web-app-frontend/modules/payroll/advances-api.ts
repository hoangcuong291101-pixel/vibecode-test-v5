import type { AdvanceStatus } from 'backend/contract';
import { request } from '../../core/api/client';

export type AdvanceRow = {
  id: number;
  employeeId: number;
  fullName: string;
  scheduleType: 'fixed' | 'shift';
  amount: number;
  reason: string;
  date: string;
  status: AdvanceStatus;
  note: string;
  period: string;
  periodLabel: string;
};

export type AdvanceLimit = { key: string; earned: number; max: number; left: number; countLeft: number };

export type AdvanceView = {
  settings: { enabled: boolean; percent: number; perPeriod: number };
  period: { key: string; label: string; start: string; end: string };
  upto: string;
  items: AdvanceRow[];
  limit: AdvanceLimit | null;
  active: boolean;
};

export const requestAdvance = (body: unknown) => request<{ item: AdvanceRow }>('POST', '/advances', body);
export const cancelAdvance = (id: number) => request<{ item: AdvanceRow }>('POST', '/advances/' + id + '/cancel');
export const approveAdvance = (id: number) => request<{ item: AdvanceRow }>('POST', '/advances/' + id + '/approve');
export const rejectAdvance = (id: number, body: { note: string }) => request<{ item: AdvanceRow }>('POST', '/advances/' + id + '/reject', body);
