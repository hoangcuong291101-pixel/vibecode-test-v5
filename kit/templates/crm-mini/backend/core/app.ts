// Entry Worker của template crm-mini (mỏng, nối route).
import { Hono } from 'hono';
import type { AppEnv } from './types';
import { sessionMiddleware } from '../modules/auth/session.middleware';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';
import { authRoutes } from '../modules/auth/index';
import { accountRoutes } from '../modules/account/index';
import { fileRoutes } from '../modules/file-upload/index';
import { workspaceMiddleware, workspacePersonalRoutes, workspaceScopedRoutes } from '../modules/team-workspace/index';
import { contactsRoutes } from '../modules/contacts/index';
import { dealsRoutes } from '../modules/deals/index';
import { followUpsRoutes } from '../modules/follow-ups/index';
import { overviewRoutes } from '../modules/overview/index';

const app = new Hono<AppEnv>();

app.use('/api/*', sessionMiddleware);

const api = new Hono<AppEnv>();
api.get('/health', (c) => c.json({ ok: true }));
api.route('/auth', authRoutes);
api.route('/account', accountRoutes);
api.route('/', fileRoutes);
api.route('/', workspacePersonalRoutes);
api.use('/workspace', workspaceMiddleware);
api.use('/workspace/*', workspaceMiddleware);
api.route('/', workspaceScopedRoutes);
api.route('/', contactsRoutes);
api.route('/', dealsRoutes);
api.route('/', followUpsRoutes);
api.route('/', overviewRoutes);

app.route('/api', api);

app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;
