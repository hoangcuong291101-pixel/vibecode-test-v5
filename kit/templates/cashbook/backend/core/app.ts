// Entry Worker của template cashbook (mỏng, nối route).
import { Hono } from 'hono';
import type { AppEnv } from './types';
import { sessionMiddleware } from '../modules/auth/session.middleware';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';
import { authRoutes } from '../modules/auth/index';
import { accountRoutes } from '../modules/account/index';
import { fileRoutes } from '../modules/file-upload/index';
import { workspaceMiddleware, workspacePersonalRoutes, workspaceScopedRoutes } from '../modules/team-workspace/index';
import {
  categoryRoutes,
  recurringRoutes,
  setupMiddleware,
  transactionRoutes,
  walletRoutes,
} from '../modules/wallet-ledger/index';
import { budgetRoutes, goalRoutes } from '../modules/budgets-goals/index';
import { debtRoutes } from '../modules/debts/index';
import { reportRoutes } from '../modules/reports/index';

const app = new Hono<AppEnv>();

app.use('/api/*', sessionMiddleware);

const api = new Hono<AppEnv>();
api.get('/health', (c) => c.json({ ok: true }));
api.route('/auth', authRoutes);
api.route('/account', accountRoutes);
// Shared modules pulled in by account (avatar upload, "teams I am in" on the account screen).
api.route('/', fileRoutes);
api.route('/', workspacePersonalRoutes);
api.use('/workspace', workspaceMiddleware);
api.use('/workspace/*', workspaceMiddleware);
api.route('/', workspaceScopedRoutes);

const cashbook = new Hono<AppEnv>();
cashbook.use('*', setupMiddleware);
cashbook.route('/', walletRoutes);
cashbook.route('/', categoryRoutes);
cashbook.route('/', transactionRoutes);
cashbook.route('/', budgetRoutes);
cashbook.route('/', debtRoutes);
cashbook.route('/', recurringRoutes);
cashbook.route('/', goalRoutes);
cashbook.route('/', reportRoutes);

api.route('/', cashbook);
app.route('/api', api);

app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;
