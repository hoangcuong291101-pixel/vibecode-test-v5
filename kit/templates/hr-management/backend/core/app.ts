// Entry Worker của template (mỏng, nối route + submodule).
import { Hono } from 'hono';
import type { AppEnv } from './types';
import { configureWorkspaceRoles } from './helpers/workspace-roles';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';

import { authRoutes, sessionMiddleware } from '../modules/auth/index';
import { accountRoutes } from '../modules/account/index';
import { fileRoutes } from '../modules/file-upload/index';
import { notificationRoutes } from '../modules/notifications/index';
import { workspaceMiddleware, workspacePersonalRoutes, workspaceScopedRoutes } from '../modules/team-workspace/index';
import { documentRoutes, workspaceDocumentRoutes } from '../modules/document-upload/index';
import {
  applicationRoutes,
  candidateExportRoutes,
  candidateRoutes,
  defaultCriteriaRoutes,
  departmentRoutes,
  emailTemplateRoutes,
  ensureWorkspaceDefaults,
  jobRoutes,
  labelRoutes,
  pipelineStageRoutes,
  publicCareersRoutes,
  recentActivityRoutes,
  reportRoutes,
  searchRoutes,
  settingsRoutes,
} from '../modules/recruiting/index';
import {
  candidateInterviewRoutes,
  interviewRoutes,
  myTaskRoutes,
  taskRoutes,
} from '../modules/interviews/index';
import {
  employeeConvertRoutes,
  employeeExportRoutes,
  employeeRoutes,
} from '../modules/employees/index';

import { registerAuthTeamWorkspace } from '../submodules/auth--team-workspace/index';
import { registerTeamWorkspaceFileUpload } from '../submodules/team-workspace--file-upload/index';
import { registerTeamWorkspaceNotifications } from '../submodules/team-workspace--notifications/index';
import { registerDocumentUploadRecruiting } from '../submodules/document-upload--recruiting/index';
import { registerTeamWorkspaceDocumentUpload } from '../submodules/team-workspace--document-upload/index';
import {
  hrInviteRoutes,
  hrMemberRoleRoutes,
  hrWorkspaceInviteRoutes,
  registerTeamWorkspaceRecruiting,
} from '../submodules/team-workspace--recruiting/index';

const INTERVIEWER_PERMISSIONS = ['activity.create'] as const;
const RECRUITER_PERMISSIONS = [
  ...INTERVIEWER_PERMISSIONS,
  'team.view',
  'overview.full',
  'job.view_all',
  'job.manage',
  'candidate.view_all',
  'candidate.manage',
  'pipeline.move',
  'interview.manage',
  'scorecard.view_all',
  'email.manage',
  'task.manage',
  'employee.view_basic',
  'export.candidates',
] as const;
const ADMIN_PERMISSIONS = [
  ...RECRUITER_PERMISSIONS,
  'employee.view_sensitive',
  'employee.manage',
  'export.employees',
  'settings.manage',
  'invite.manage',
  'member.manage',
  'workspace.edit',
] as const;
const OWNER_PERMISSIONS = [...ADMIN_PERMISSIONS, 'workspace.delete'] as const;

configureWorkspaceRoles({
  labels: {
    owner: 'Quản trị (chủ)',
    admin: 'Quản trị',
    recruiter: 'Tuyển dụng',
    interviewer: 'Người phỏng vấn',
  },
  permissions: {
    owner: OWNER_PERMISSIONS,
    admin: ADMIN_PERMISSIONS,
    recruiter: RECRUITER_PERMISSIONS,
    interviewer: INTERVIEWER_PERMISSIONS,
  },
  defaultRole: 'interviewer',
  formerOwnerRole: 'admin',
  assignableRoles: ['admin', 'recruiter', 'interviewer'],
});

registerAuthTeamWorkspace();
registerTeamWorkspaceFileUpload();
registerTeamWorkspaceNotifications();
registerDocumentUploadRecruiting();
registerTeamWorkspaceDocumentUpload();
registerTeamWorkspaceRecruiting();

const SCOPED_PREFIXES = [
  '/workspace',
  '/settings',
  '/default-criteria',
  '/departments',
  '/email-templates',
  '/labels',
  '/activities',
  '/jobs',
  '/candidates',
  '/applications',
  '/pipeline-stages',
  '/interviews',
  '/scorecards',
  '/tasks',
  '/my-tasks',
  '/employees',
  '/reports',
  '/search',
  '/exports',
];

const app = new Hono<AppEnv>();

app.use('/api/*', async (c, next) => {
  if (c.req.path.startsWith('/api/public/') || (c.req.method === 'GET' && c.req.path.startsWith('/api/invites/'))) {
    await next();
    return;
  }
  return sessionMiddleware(c, next);
});

const api = new Hono<AppEnv>();
api.get('/health', (c) => c.json({ ok: true }));
api.route('/auth', authRoutes);
api.route('/invites', hrInviteRoutes);
api.route('/', publicCareersRoutes);

// 1. Module nền & cá nhân (không cần X-Workspace-Id)
api.route('/account', accountRoutes);
api.route('/notifications', notificationRoutes);
api.route('/', fileRoutes);
api.route('/', documentRoutes);

api.post('/workspaces', async (c, next) => {
  await next();
  if (c.res.status === 201) {
    const body = (await c.res.clone().json().catch(() => null)) as { id?: number; name?: string } | null;
    if (body?.id && body?.name) {
      await ensureWorkspaceDefaults(c.env.DB, body.id, body.name, new Date().toISOString());
    }
  }
});
api.route('/', workspacePersonalRoutes);

// 2. Module theo doanh nghiệp (bắt buộc có header X-Workspace-Id)
for (const prefix of SCOPED_PREFIXES) {
  api.use(prefix, workspaceMiddleware);
  api.use(`${prefix}/*`, workspaceMiddleware);
}

api.route('/', hrMemberRoleRoutes);
api.route('/workspace', hrWorkspaceInviteRoutes);
api.route('/', workspaceScopedRoutes);
api.route('/', settingsRoutes);
api.route('/', defaultCriteriaRoutes);
api.route('/', departmentRoutes);
api.route('/', emailTemplateRoutes);
api.route('/', labelRoutes);
api.route('/', recentActivityRoutes);
api.route('/', workspaceDocumentRoutes);
api.route('/', jobRoutes);
api.route('/', pipelineStageRoutes);
api.route('/', applicationRoutes);
api.route('/applications', employeeConvertRoutes);
api.route('/', candidateRoutes);
api.route('/candidates', candidateInterviewRoutes);
api.route('/interviews', interviewRoutes);
api.route('/my-tasks', myTaskRoutes);
api.route('/tasks', taskRoutes);
api.route('/', reportRoutes);
api.route('/', searchRoutes);
api.route('/', candidateExportRoutes);
api.route('/exports', employeeExportRoutes);
api.route('/employees', employeeRoutes);

app.route('/api', api);
app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;
