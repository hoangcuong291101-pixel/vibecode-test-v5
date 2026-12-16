import { env } from 'cloudflare:workers';
import { jsonBody } from './helpers';
import { callApi } from './auth-helpers';

// Helpers for the team-checklist tests: a workspace with an owner, a manager, a member and an outsider.
export type Row = { id: number; title: string; username: string; role: string; [field: string]: unknown };
// The shapes the tests read from API responses; any other field is read as unknown.
export type Json = {
  id: number;
  total: number;
  todayDate: string;
  user: Row;
  items: Row[];
  groups: Record<string, Row[]>;
  counts: Record<string, number>;
  [field: string]: unknown;
};

let counter = 0;
export const uniqueName = (prefix: string) => `${prefix}${Date.now().toString(36)}${counter++}`;

export type Scenario = { ws: number; owner: string; manager: string; member: string; outsider: string };

// Sends a JSON request as `as`; `ws` adds the X-Workspace-Id header.
export async function send(as: string, method: string, path: string, body?: unknown, ws?: number): Promise<Response> {
  const init: RequestInit = body === undefined ? { method } : jsonBody(method, body);
  const headers = new Headers(init.headers);
  if (ws !== undefined) headers.set('X-Workspace-Id', String(ws));
  return callApi(path, { ...init, headers }, as);
}

export async function sendJson(as: string, method: string, path: string, body?: unknown, ws?: number): Promise<{ status: number; body: Json }> {
  const response = await send(as, method, path, body, ws);
  return { status: response.status, body: (await response.json()) as Json };
}

export async function invitePerson(ws: number, from: string, to: string): Promise<Json> {
  const sent = await sendJson(from, 'POST', '/api/workspace/invitations', { username: to }, ws);
  return sent.body;
}

export async function join(ws: number, from: string, person: string): Promise<void> {
  const invitation = await invitePerson(ws, from, person);
  await sendJson(person, 'PATCH', `/api/invitations/${invitation.id}`, { action: 'accept' });
}

import { getAssignableRoles } from '../../helpers/workspace-roles';

export async function makeScenario(): Promise<Scenario> {
  const names = { owner: uniqueName('own'), manager: uniqueName('mgr'), member: uniqueName('mem'), outsider: uniqueName('out') };
  // Every test account must exist before it can be invited (callApi signs it up on first use).
  for (const name of Object.values(names)) await callApi('/api/auth/me', {}, name);
  const created = await sendJson(names.owner, 'POST', '/api/workspaces', { name: 'Nhóm thử', color: 'teal' });
  const ws = created.body.id as number;
  await join(ws, names.owner, names.manager);
  await join(ws, names.owner, names.member);
  const me = await sendJson(names.manager, 'GET', '/api/auth/me');
  const managerRole = getAssignableRoles()[0];
  await sendJson(names.owner, 'PATCH', `/api/workspace/members/${me.body.user.id}`, { role: managerRole }, ws);
  return { ws, ...names };
}

export async function userId(name: string): Promise<number> {
  const me = await sendJson(name, 'GET', '/api/auth/me');
  return me.body.user.id as number;
}

// The completion flag is stored in the database and is not editable through the status form.
export async function fixtureStatusId(s: Scenario, key: string): Promise<number> {
  if (key === 'planned') {
    return (await env.DB.prepare('SELECT id FROM workspace_statuses WHERE workspace_id = ? AND is_default = 1').bind(s.ws).first<number>('id'))!;
  }
  await env.DB.prepare(`INSERT OR IGNORE INTO workspace_statuses (workspace_id, name, name_key, color, is_complete)
    VALUES (?, ?, ?, 'blue', ?)`).bind(s.ws, key, key, Number(key === 'done')).run();
  return (await env.DB.prepare('SELECT id FROM workspace_statuses WHERE workspace_id = ? AND name_key = ?').bind(s.ws, key).first<number>('id'))!;
}

export async function createTask(s: Scenario, fields: Record<string, unknown>, as = s.owner): Promise<Json> {
  const { status, ...rest } = fields;
  const created = await sendJson(as, 'POST', '/api/tasks', { title: 'Việc thử', ...rest }, s.ws);
  if (status === undefined) return created.body;
  return (await sendJson(s.owner, 'PATCH', `/api/tasks/${created.body.id}`, { statusId: await fixtureStatusId(s, String(status)) }, s.ws)).body;
}
