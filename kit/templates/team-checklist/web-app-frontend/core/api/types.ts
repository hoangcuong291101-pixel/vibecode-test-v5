// Types of the B2 API contract (specs/PLAN.md "Hợp đồng API"). JSON keys are camelCase; dates are yyyy-mm-dd (Vietnam time), instants are ISO-8601 UTC.
export type Role = 'owner' | 'manager' | 'member';
export type LabelColor = 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple';

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };
export type UserRef = { id: number; displayName: string; avatarUrl: string | null };
// The signed-in person (/api/auth/me, sign-in, sign-up, account routes).
export type User = { id: number; username: string; displayName: string; avatarUrl: string | null };
export type WorkspaceRef = { id: number; name: string; color: LabelColor };

export type Workspace = {
  id: number;
  name: string;
  color: LabelColor;
  role: Role;
  memberCount: number;
  openTaskCount: number;
  overdueCount: number;
  unassignedCount: number;
  createdAt: string;
};

export type Member = {
  userId: number;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  joinedAt: string;
  isMe: boolean;
  openTaskCount: number;
  overdueCount: number;
  // True when this account was created by the team; disabled accounts cannot sign in.
  managed: boolean;
  disabled: boolean;
};

export type Label = { id: number; name: string; color: LabelColor; usage: number };
export type StatusSummary = { id: number; name: string; color: LabelColor; isComplete: boolean };
export type WorkspaceStatus = StatusSummary & { isDefault: boolean; usage: number };
export type LabelRef = { id: number; name: string; color: LabelColor };
// A subtask is a plain checklist item: no status, only done or not.
export type Subtask = { id: number; taskId: number; title: string; done: boolean; position: number };

export type Task = {
  id: number;
  workspaceId: number;
  workspace: WorkspaceRef;
  title: string;
  description: string;
  statusId: number;
  taskStatus: StatusSummary;
  dueDate: string | null;
  assigneeId: number | null;
  assignee: UserRef | null;
  createdBy: UserRef;
  labels: LabelRef[];
  subtaskCount: { done: number; total: number };
  commentCount: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// Detail adds the subtasks and what the caller may do.
export type TaskDetail = Task & { subtasks: Subtask[]; permissions: { edit: boolean; delete: boolean } };

// An image stored on the server (POST /api/uploads); url is /api/files/<id>.
export type UploadedFile = { id: number; url: string; contentType: string; sizeBytes: number; originalName: string; createdAt: string };

export type Comment = {
  id: number;
  body: string;
  author: UserRef;
  attachments: UploadedFile[];
  isMine: boolean;
  canDelete: boolean;
  edited: boolean;
  createdAt: string;
  updatedAt: string;
};

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked';
export type Invitation = {
  id: number;
  workspace: WorkspaceRef;
  invitedBy: UserRef;
  invitee: UserRef & { username: string };
  status: InvitationStatus;
  createdAt: string;
  respondedAt: string | null;
};
export type SignupInvitation = { id: number; username: string; createdAt: string; status: 'pending'; signupToken: string | null };
export type TeamInvitation = Invitation | SignupInvitation;
export type InvitationIdentity = { username: string; user: (UserRef & { username: string }) | null };

export type Note = { id: number; title: string; body: string; createdAt: string; updatedAt: string };

export type NotificationType = 'invited' | 'invite_accepted' | 'invite_declined' | 'assigned' | 'commented' | 'status_changed';
export type Notification = {
  id: number;
  type: NotificationType;
  actor: UserRef;
  workspace: { id: number; name: string } | null;
  taskId: number | null;
  taskTitle: string | null;
  invitationId: number | null;
  readAt: string | null;
  createdAt: string;
};

export type MyTaskGroupKey = 'overdue' | 'today' | 'tomorrow' | 'thisWeek' | 'later' | 'noDate' | 'done';
export type MyTasksDue = {
  todayDate: string;
  groups: Record<MyTaskGroupKey, Task[]>;
  counts: Record<MyTaskGroupKey, number> & { total: number };
};

export type KanbanColumn = { status: WorkspaceStatus; items: Task[]; count: number; page: number; pageSize: number };
export type KanbanView = { workspaceId: number | null; columns: KanbanColumn[] };
export type TaskStatusFilter = string;
export type Ok = { ok: true };
