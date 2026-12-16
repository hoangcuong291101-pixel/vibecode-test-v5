// Entry Worker của template (mỏng, chỉ có health check cho starter).
import { Hono } from 'hono';
import { errorHandler, notFoundHandler } from './middleware/error-handler.middleware';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>();

app.get('/api/health', (c) => c.json({ ok: true }));

app.notFound(notFoundHandler);
app.onError(errorHandler);

export default app;
