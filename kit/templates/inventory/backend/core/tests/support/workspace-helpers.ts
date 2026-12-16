import { jsonBody } from './helpers';
import { callApi } from './auth-helpers';

export type Row = { id: number; [field: string]: unknown };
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

export type ShopScenario = {
  ws: number;
  owner: string;
  member: string;
  outsider: string;
};

export async function createShopScenario(): Promise<ShopScenario> {
  const owner = uniqueName('owner');
  const member = uniqueName('staff');
  const outsider = uniqueName('out');
  // Every test account must exist before it can be invited (callApi signs it up on first use).
  for (const name of [owner, member, outsider]) await callApi('/api/auth/me', {}, name);

  const wsRes = await sendJson(owner, 'POST', '/api/workspaces', { name: `Tạp hoá ${uniqueName('s')}` });
  const ws = wsRes.body.id;

  const invitation = await sendJson(owner, 'POST', '/api/workspace/invitations', { username: member }, ws);
  await sendJson(member, 'PATCH', `/api/invitations/${invitation.body.id}`, { action: 'accept' });

  return { ws, owner, member, outsider };
}
