// Entry Worker của template inventory (mỏng, nối route + submodule).
import { Hono } from 'hono';
import type { AppEnv } from './types';
import { initShopWorkspaceRoles } from './helpers/shop-roles';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';
import { sessionMiddleware } from '../modules/auth/session.middleware';
import { workspaceMiddleware } from '../modules/team-workspace/index';

import { authRoutes } from '../modules/auth/index';
import { accountRoutes } from '../modules/account/index';
import { fileRoutes } from '../modules/file-upload/index';
import { workspacePersonalRoutes, workspaceScopedRoutes } from '../modules/team-workspace/index';
import { categoryRoutes, productRoutes, supplierRoutes } from '../modules/product-catalog/index';
import { stockCountRoutes, stockRoutes } from '../modules/stock/index';
import { customerRoutes, orderRoutes, shopSettingsRoutes } from '../modules/sales-pos/index';
import { reportRoutes } from '../modules/reports/index';
import { shopInvitePersonalRoutes, shopInviteScopedRoutes } from '../modules/shop-invites/index';

import { registerAuthTeamWorkspace } from '../submodules/auth--team-workspace/index';

initShopWorkspaceRoles();
registerAuthTeamWorkspace();

const app = new Hono<AppEnv>();

app.use('/api/*', sessionMiddleware);

const api = new Hono<AppEnv>();
api.get('/health', (c) => c.json({ ok: true }));

// 1. Module nền & cá nhân (không cần X-Workspace-Id)
api.route('/auth', authRoutes);
api.route('/account', accountRoutes);
api.route('/', fileRoutes);
api.route('/', workspacePersonalRoutes);
api.route('/', shopInvitePersonalRoutes);

// 2. Module theo cửa hàng (bắt buộc có header X-Workspace-Id)
const SCOPED_PREFIXES = [
  '/workspace',
  '/shop-settings',
  '/categories',
  '/suppliers',
  '/products',
  '/customers',
  '/stock-docs',
  '/stock',
  '/stock-counts',
  '/orders',
  '/dashboard',
  '/reports',
];
for (const prefix of SCOPED_PREFIXES) {
  api.use(prefix, workspaceMiddleware);
  api.use(`${prefix}/*`, workspaceMiddleware);
}

api.route('/', workspaceScopedRoutes);
api.route('/', shopInviteScopedRoutes);
api.route('/', shopSettingsRoutes);
api.route('/', categoryRoutes);
api.route('/', supplierRoutes);
api.route('/', productRoutes);
api.route('/', customerRoutes);
api.route('/', stockRoutes);
api.route('/', stockCountRoutes);
api.route('/', orderRoutes);
api.route('/', reportRoutes);

app.route('/api', api);
app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;
