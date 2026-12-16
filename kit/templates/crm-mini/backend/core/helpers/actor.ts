import type { Context } from 'hono';
import { BusinessError } from '../errors';
import type { Role } from './workspace-roles';
import type { AppEnv } from '../types';

export type WorkspaceActor = {
  workspaceId: number;
  userId: number;
  role: Role;
};

export function actorOf(c: Context<AppEnv>): WorkspaceActor {
  const workspaceId = c.get('workspaceId');
  const userId = c.get('userId');
  const role = c.get('workspaceRole');
  if (!workspaceId || !userId || !role) {
    throw new BusinessError(403, 'Không có quyền truy cập nhóm.');
  }
  return { workspaceId, userId, role };
}

export function parsePositiveId(raw: string | undefined, message: string): number {
  if (!raw || !/^\d+$/.test(raw)) throw new BusinessError(404, message);
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) throw new BusinessError(404, message);
  return id;
}

export function parseOptionalId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const id = Number(raw);
  return id > 0 ? id : undefined;
}
