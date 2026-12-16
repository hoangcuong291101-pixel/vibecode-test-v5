// Entry Worker của template timesheet.
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from './timesheet-types';
import { BusinessError } from './errors';
import { nowFor } from './lib/clock';
import { testRoutes } from './test.route';
import { authRoutes, getUser, readBadgeCounts, sessionMiddleware } from '../modules/staff-auth/index';
import { notificationRoutes } from '../modules/timesheet-notifications/index';
import { peopleRoutes } from '../modules/staff-accounts/index';
import { scheduleRoutes } from '../modules/shift-schedule/index';
import { leaveRoutes } from '../modules/leave-approval/index';
import { attendanceRoutes, clockRoutes } from '../modules/attendance/index';
import { advanceRoutes, closePeriods, exportRoutes, recordRoutes, reportRoutes, settingsRoutes } from '../modules/payroll/index';

const api = new Hono<AppEnv>();

api.get('/health', (c) => c.json({ ok: true }));
api.route('/', authRoutes);
api.route('/', notificationRoutes);
api.route('/', peopleRoutes);
api.route('/', settingsRoutes);
api.route('/', scheduleRoutes);
api.route('/', clockRoutes);
api.route('/', attendanceRoutes);
api.route('/', leaveRoutes);
api.route('/', advanceRoutes);
api.route('/', recordRoutes);
api.route('/', reportRoutes);
api.route('/', exportRoutes);
api.route('/test', testRoutes);
api.get('/admin/badges', async (c) => {
  const user = await getUser(c.env.DB, c.get('userId')!);
  if (user.role !== 'admin') throw new BusinessError(403, 'Bạn không có quyền xem trang này.');
  return c.json(await readBadgeCounts(c.env.DB));
});

const app = new Hono<AppEnv>();

app.use('/api/*', sessionMiddleware);
app.route('/api', api);

app.notFound((c) => c.json({ error: 'Không tìm thấy đường dẫn này.' }, 404));

app.onError((error, c) => {
  if (error instanceof BusinessError) return c.json({ error: error.message }, error.status);
  if (error instanceof SyntaxError || (error instanceof HTTPException && error.status === 400)) {
    return c.json({ error: 'Dữ liệu gửi lên không hợp lệ.' }, 400);
  }
  console.error(error);
  return c.json({ error: 'Có lỗi xảy ra, vui lòng thử lại.' }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_controller: ScheduledController, env: AppEnv['Bindings'], ctx: ExecutionContext) {
    ctx.waitUntil(closePeriods(env.DB, nowFor(env)).then(() => undefined));
  },
} satisfies ExportedHandler<AppEnv['Bindings']>;
