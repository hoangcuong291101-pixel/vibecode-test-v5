import type { PayKind, ScheduleType } from 'backend/contract';
import type { EmployeeInput } from 'backend/contract';
import { request } from '../../core/api/client';

export type PersonRow = {
  id: number; fullName: string; position: string; phone: string; birthDate: string; startDate: string; scheduleType: ScheduleType;
  status: 'active' | 'inactive'; typeEnabled: boolean; canEditOwnShifts: boolean; rate: { date: string; kind: PayKind; amount: number } | null;
  username: string | null; pattern: (number | null)[];
};
export type PeopleData = {
  items: PersonRow[];
  options: {
    types: Record<ScheduleType, boolean>; typeDefaults: Record<ScheduleType, { kind: PayKind; amount: number }>;
    fixed: { days: number[]; start: string; end: string } | null; templates: { id: number; name: string }[];
  };
};
export const savePerson = (id: number | null, input: EmployeeInput) =>
  id === null ? request<{ item: PersonRow }>('POST', '/people', input) : request<{ item: PersonRow }>('PATCH', '/people/' + id, input);
