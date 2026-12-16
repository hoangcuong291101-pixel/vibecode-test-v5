// Entry Worker của template (mỏng, nối route + submodule).
import { Hono } from 'hono';
import type { AppEnv } from './types';
import { sessionMiddleware } from '../modules/auth/session.middleware';
import { workspaceMiddleware } from '../modules/team-workspace/workspace.middleware';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';

import { authRoutes } from '../modules/auth/index';
import { accountRoutes } from '../modules/account/index';
import { fileRoutes } from '../modules/file-upload/index';
import { notificationRoutes } from '../modules/notifications/index';
import { workspacePersonalRoutes, workspaceScopedRoutes } from '../modules/team-workspace/team-workspace.route';
import { noteRoutes } from '../modules/personal-notes/index';
import { taskPersonalRoutes, taskScopedRoutes } from '../modules/task-checklist/index';

import { registerAuthTeamWorkspace } from '../submodules/auth--team-workspace/index';
import { registerTeamWorkspaceFileUpload } from '../submodules/team-workspace--file-upload/index';
import { registerTeamWorkspaceNotifications } from '../submodules/team-workspace--notifications/index';
import { registerFileUploadTaskChecklist } from '../submodules/file-upload--task-checklist/index';
import { registerTaskChecklistTeamWorkspace } from '../submodules/task-checklist--team-workspace/index';
import { registerTaskChecklistNotifications } from '../submodules/task-checklist--notifications/index';

registerAuthTeamWorkspace();
registerTeamWorkspaceFileUpload();
registerTeamWorkspaceNotifications();
registerFileUploadTaskChecklist();
registerTaskChecklistTeamWorkspace();
registerTaskChecklistNotifications();

const app = new Hono<AppEnv>();

app.use('/api/*', sessionMiddleware);

const api = new Hono<AppEnv>();
api.get('/health', (c) => c.json({ ok: true }));

// 1. Module nền & cá nhân (không cần X-Workspace-Id)
api.route('/auth', authRoutes);
api.route('/account', accountRoutes);
api.route('/', noteRoutes);
api.route('/notifications', notificationRoutes);
api.route('/', fileRoutes);
api.route('/', workspacePersonalRoutes);
api.route('/', taskPersonalRoutes);

// 2. Module theo nhóm (bắt buộc có header X-Workspace-Id)
for (const prefix of ['/workspace', '/tasks', '/subtasks', '/comments', '/labels']) {
  api.use(prefix, workspaceMiddleware);
  api.use(`${prefix}/*`, workspaceMiddleware);
}
api.route('/', workspaceScopedRoutes);
api.route('/', taskScopedRoutes);

app.route('/api', api);
app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;

