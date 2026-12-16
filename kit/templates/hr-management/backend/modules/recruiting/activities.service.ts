import { hrCan as can } from '../../core/helpers/hr-roles';
import type { Access } from "../team-workspace/index";
import * as activitiesRepo from './activities.repo';
import type { ActivityItem, ActivityKind } from './activities.repo';
import { assertCandidateVisible } from './access.service';

export async function logSystem(
  db: D1Database,
  workspaceId: number,
  candidateId: number,
  applicationId: number | null,
  content: string,
  actorId: number | null,
  now = new Date().toISOString(),
): Promise<number> {
  return activitiesRepo.insertActivity(db, {
    workspaceId,
    candidateId,
    applicationId,
    kind: 'system',
    content,
    actorId,
    createdAt: now,
  });
}

export async function listCandidateActivities(access: Access, candidateId: number): Promise<{ items: ActivityItem[] }> {
  await assertCandidateVisible(access, candidateId);
  const items = await activitiesRepo.listByCandidate(access.db, access.workspaceId, candidateId);
  return { items };
}

export async function createCandidateActivity(
  access: Access,
  candidateId: number,
  input: { kind: Extract<ActivityKind, 'note' | 'call' | 'email'>; content: string; applicationId?: number | null },
): Promise<ActivityItem> {
  await assertCandidateVisible(access, candidateId);
  const now = new Date().toISOString();
  const id = await activitiesRepo.insertActivity(access.db, {
    workspaceId: access.workspaceId,
    candidateId,
    applicationId: input.applicationId ?? null,
    kind: input.kind,
    content: input.content,
    actorId: access.userId,
    createdAt: now,
  });
  const items = await activitiesRepo.listByCandidate(access.db, access.workspaceId, candidateId);
  return items.find((i) => i.id === id) ?? items[0];
}

export async function listRecentActivities(access: Access): Promise<{ items: ActivityItem[] }> {
  const fullView = can(access.role, 'candidate.view_all');
  const items = await activitiesRepo.listRecent(access.db, access.workspaceId, access.userId, fullView, 10);
  return { items };
}
