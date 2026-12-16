import type { ActiveTemplate, Holiday, RuleVersion, Settings } from 'backend/contract';
import { request } from '../../core/api/client';

export type RuleRow = Pick<RuleVersion, 'name' | 'direction' | 'unit' | 'value' | 'description' | 'scope'> & { id: number };
export type SettingsView = {
  settings: Settings;
  fixed: { days: number[]; start: string; end: string; breakStart: string; breakEnd: string } | null;
  dayHours: { date: string; start: string; end: string }[];
  templates: ActiveTemplate[];
  holidays: Holiday[];
  rules: RuleRow[];
  shiftPeople: { id: number; fullName: string; position: string; canEditOwnShifts: boolean; pattern: (number | null)[] }[];
  employees: { id: number; fullName: string }[];
  counts: { fixed: number; shift: number };
  pendingLeaves: number;
};
// Every save answers with the whole view, so the screen just shows it.
const send = (method: 'POST' | 'PATCH' | 'DELETE' | 'PUT', path: string, body?: unknown) => request<SettingsView>(method, '/settings' + path, body);
export const saveSettings = (path: string, body: unknown) => send('PATCH', path, body);
export const addItem = (list: 'templates' | 'holidays' | 'rules', body: unknown) => send('POST', '/' + list, body);
export const editItem = (list: 'templates' | 'holidays' | 'rules', id: number, body: unknown) => send('PATCH', '/' + list + '/' + id, body);
export const removeItem = (path: string) => send('DELETE', path);
export const saveStanding = (id: number, body: unknown) => send('PUT', '/standing/' + id, body);
