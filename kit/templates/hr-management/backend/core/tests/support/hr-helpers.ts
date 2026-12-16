// HR test helpers (template-owned): a workspace with owner, admin, recruiter, interviewer and an outsider, joined by invite codes.
import { jsonBody } from './helpers';
import { callApi } from './auth-helpers';

export type Row = { id: number; title?: string; username?: string; role?: string; [field: string]: unknown };
export type Json = {
  id: number;
  code?: string;
  items: Row[];
  user: Row;
  [field: string]: unknown;
};

let counter = 0;
export const uniqueName = (prefix: string) => `${prefix}${Date.now().toString(36)}${counter++}`;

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

export async function joinByRole(
  ws: number,
  owner: string,
  person: string,
  role: 'admin' | 'recruiter' | 'interviewer',
): Promise<void> {
  const created = await sendJson(owner, 'POST', '/api/workspace/invite-codes', { role }, ws);
  await sendJson(person, 'POST', `/api/invites/${created.body.code}/join`);
}

export type HrScenario = {
  ws: number;
  owner: string;
  admin: string;
  recruiter: string;
  interviewer: string;
  outsider: string;
};

export async function createHrScenario(): Promise<HrScenario> {
  const owner = uniqueName('owner');
  const admin = uniqueName('admin');
  const recruiter = uniqueName('rec');
  const interviewer = uniqueName('int');
  const outsider = uniqueName('out');

  const wsRes = await sendJson(owner, 'POST', '/api/workspaces', { name: `Hoa Sen ${uniqueName('ws')}`, color: 'blue' });
  const ws = wsRes.body.id;

  await joinByRole(ws, owner, admin, 'admin');
  await joinByRole(ws, owner, recruiter, 'recruiter');
  await joinByRole(ws, owner, interviewer, 'interviewer');
  // Ensure outsider has a user account
  await sendJson(outsider, 'GET', '/api/workspaces');

  return { ws, owner, admin, recruiter, interviewer, outsider };
}
