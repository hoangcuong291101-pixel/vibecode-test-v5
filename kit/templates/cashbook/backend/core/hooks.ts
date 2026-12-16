// Hook registries in backend/core/ so shared modules never import business modules or optional siblings directly.
// Submodules (e.g. backend/submodules/<a>--<b>/) or app.ts register implementations at startup.
import type { Role } from './helpers/workspace-roles';
import type { ObjectStorage } from './lib/storage';

// --- 1. auth <-> team-workspace (signup invite) ---
export type SignupInvitePreview = {
  id: number;
  workspaceId: number;
  workspaceName: string;
  username: string;
  nonce: string;
  expiresAt: string;
  createdAt: string;
  hasAccount: boolean;
  role?: Role;
  createdBy?: number;
};

export type NewAuthUser = {
  username: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  passwordIterations: number;
};

type SignupInviteResolver = (db: D1Database, token: string) => Promise<SignupInvitePreview>;
type SignupInviteClaimer = (db: D1Database, invite: SignupInvitePreview, user: NewAuthUser, now: string) => Promise<number | null>;

let signupInviteResolver: SignupInviteResolver | null = null;
let signupInviteClaimer: SignupInviteClaimer | null = null;

export function registerSignupInviteHooks(hooks: {
  resolve: SignupInviteResolver;
  claim: SignupInviteClaimer;
}): void {
  signupInviteResolver = hooks.resolve;
  signupInviteClaimer = hooks.claim;
}

export function getSignupInviteResolver(): SignupInviteResolver | null {
  return signupInviteResolver;
}

export function getSignupInviteClaimer(): SignupInviteClaimer | null {
  return signupInviteClaimer;
}

// --- 2. file-upload <-> team-workspace / business modules ---
export type FileAccessContext = {
  db: D1Database;
  bucket: ObjectStorage;
  userId: number;
};

export type FileAccessTarget = {
  id: number;
  ownerType: string;
  ownerId: number | null;
  workspaceId: number | null;
  uploadedBy: number;
};

type WorkspaceMembershipChecker = (db: D1Database, workspaceId: number, userId: number) => Promise<Role | null>;
type FileReadAuthorizer = (ctx: FileAccessContext, file: FileAccessTarget) => Promise<boolean>;

let workspaceMembershipChecker: WorkspaceMembershipChecker | null = null;
const fileReadAuthorizers = new Map<string, FileReadAuthorizer>();

export function registerWorkspaceMembershipChecker(fn: WorkspaceMembershipChecker): void {
  workspaceMembershipChecker = fn;
}

export function getWorkspaceMembershipChecker(): WorkspaceMembershipChecker | null {
  return workspaceMembershipChecker;
}

export function registerFileReadAuthorizer(ownerType: string, fn: FileReadAuthorizer): void {
  fileReadAuthorizers.set(ownerType, fn);
}

export function getFileReadAuthorizer(ownerType: string): FileReadAuthorizer | undefined {
  return fileReadAuthorizers.get(ownerType);
}

// --- 3. team-workspace <-> file-upload / notifications / business modules ---
type WorkspaceDeletedListener = (db: D1Database, bucket: ObjectStorage, workspaceId: number) => Promise<void>;
type WorkspaceMemberRemovedListener = (db: D1Database, workspaceId: number, userId: number, now: string) => Promise<void>;

const workspaceDeletedListeners: WorkspaceDeletedListener[] = [];
const workspaceMemberRemovedListeners: WorkspaceMemberRemovedListener[] = [];

export function onWorkspaceDeleted(fn: WorkspaceDeletedListener): void {
  workspaceDeletedListeners.push(fn);
}

export async function emitWorkspaceDeleted(db: D1Database, bucket: ObjectStorage, workspaceId: number): Promise<void> {
  for (const fn of workspaceDeletedListeners) await fn(db, bucket, workspaceId);
}

export function onWorkspaceMemberRemoved(fn: WorkspaceMemberRemovedListener): void {
  workspaceMemberRemovedListeners.push(fn);
}

export async function emitWorkspaceMemberRemoved(db: D1Database, workspaceId: number, userId: number, now: string): Promise<void> {
  for (const fn of workspaceMemberRemovedListeners) await fn(db, workspaceId, userId, now);
}

export type WorkspaceStats = { openTaskCount: number; overdueCount: number; unassignedCount: number };
export type MemberStats = { openTaskCount: number; overdueCount: number };

type WorkspaceStatsEnricher = (db: D1Database, userId: number, workspaceIds: number[]) => Promise<Map<number, WorkspaceStats>>;
type MemberStatsEnricher = (db: D1Database, workspaceId: number, userIds: number[]) => Promise<Map<number, MemberStats>>;

let workspaceStatsEnricher: WorkspaceStatsEnricher | null = null;
let memberStatsEnricher: MemberStatsEnricher | null = null;

export function registerWorkspaceStatsEnricher(fn: WorkspaceStatsEnricher): void {
  workspaceStatsEnricher = fn;
}

export function getWorkspaceStatsEnricher(): WorkspaceStatsEnricher | null {
  return workspaceStatsEnricher;
}

export function registerMemberStatsEnricher(fn: MemberStatsEnricher): void {
  memberStatsEnricher = fn;
}

export function getMemberStatsEnricher(): MemberStatsEnricher | null {
  return memberStatsEnricher;
}

// --- 4. notifications <-> team-workspace / business modules ---
export type NotificationEvent = {
  recipientId: number;
  actorId: number;
  type: string;
  workspaceId: number | null;
  taskId?: number | null;
  invitationId?: number | null;
};

type NotificationRecorder = (db: D1Database, events: NotificationEvent[]) => Promise<void>;
let notificationRecorder: NotificationRecorder | null = null;

type InvitationInsert = { afterInvitationInsert: true; createdAt: string };
type InvitationRecorder = (db: D1Database, createdAt: string) => D1PreparedStatement;
let invitationRecorder: InvitationRecorder | undefined;

export function registerNotificationRecorder(fn: NotificationRecorder, afterInsert?: InvitationRecorder): void {
  notificationRecorder = fn;
  invitationRecorder = afterInsert;
}

export function emitNotifications(db: D1Database, events: NotificationEvent[]): Promise<void>;
export function emitNotifications(db: D1Database, event: InvitationInsert): D1PreparedStatement[];
export function emitNotifications(db: D1Database, event: NotificationEvent[] | InvitationInsert) {
  if (Array.isArray(event)) return notificationRecorder?.(db, event) ?? Promise.resolve();
  return invitationRecorder ? [invitationRecorder(db, event.createdAt)] : [];
}

export type NotificationEnrichTarget = {
  id: number;
  workspace: { id: number; name: string } | null;
  taskId: number | null;
  taskTitle: string | null;
};

type NotificationEnricher<T extends NotificationEnrichTarget = NotificationEnrichTarget> = (
  db: D1Database,
  userId: number,
  items: T[],
) => Promise<T[]>;

const notificationEnrichers: NotificationEnricher[] = [];

export function registerNotificationEnricher<T extends NotificationEnrichTarget>(fn: NotificationEnricher<T>): void {
  notificationEnrichers.push(fn as unknown as NotificationEnricher);
}

export async function runNotificationEnrichers<T extends NotificationEnrichTarget>(
  db: D1Database,
  userId: number,
  items: T[],
): Promise<T[]> {
  let current = items;
  for (const fn of notificationEnrichers) {
    current = (await fn(db, userId, current)) as T[];
  }
  return current;
}
