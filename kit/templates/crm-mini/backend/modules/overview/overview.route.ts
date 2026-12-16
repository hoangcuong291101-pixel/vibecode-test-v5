import { Hono } from 'hono';
import { actorOf } from '../../core/helpers/actor';
import type { AppEnv } from '../../core/types';
import { OVERVIEW_SCOPES, type OverviewScope } from './overview.schema';
import { getOverview } from './overview.repo';

export const overviewRoutes = new Hono<AppEnv>().get('/workspace/overview', async (c) => {
  const rawScope = c.req.query('scope') ?? 'team';
  const scope: OverviewScope = (OVERVIEW_SCOPES as readonly string[]).includes(rawScope) ? (rawScope as OverviewScope) : 'team';
  const actor = actorOf(c);
  const data = await getOverview(c.env.DB, actor.workspaceId, actor.userId, scope);
  return c.json(data);
});
