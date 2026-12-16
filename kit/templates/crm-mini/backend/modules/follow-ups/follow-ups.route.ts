import { Hono } from 'hono';
import { actorOf, parseOptionalId, parsePositiveId } from '../../core/helpers/actor';
import { validateRequestJson } from '../../core/middleware/validate.middleware';
import type { AppEnv } from '../../core/types';
import { CreateFollowUpSchema, FOLLOW_UP_TABS, UpdateFollowUpSchema, type FollowUpTab } from './follow-ups.schema';
import * as service from './follow-ups.service';

export const followUpsRoutes = new Hono<AppEnv>()
  .get('/workspace/follow-ups', async (c) => {
    const rawTab = c.req.query('tab') ?? 'today';
    const tab = (FOLLOW_UP_TABS as readonly string[]).includes(rawTab) ? (rawTab as FollowUpTab) : 'today';
    const ownerId = parseOptionalId(c.req.query('ownerId'));
    const res = await service.listFollowUps(c.env.DB, actorOf(c), tab, ownerId);
    return c.json(res);
  })
  .get('/workspace/contacts/:contactId/follow-ups', async (c) => {
    const contactId = parsePositiveId(c.req.param('contactId'), 'Không tìm thấy khách hàng này.');
    const items = await service.listByContact(c.env.DB, actorOf(c), contactId);
    return c.json({ items });
  })
  .post('/workspace/follow-ups', validateRequestJson(CreateFollowUpSchema), async (c) => {
    const created = await service.createFollowUp(c.env.DB, actorOf(c), c.req.valid('json'));
    return c.json(created, 201);
  })
  .patch('/workspace/follow-ups/:id', validateRequestJson(UpdateFollowUpSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy nhắc việc này.');
    const updated = await service.updateFollowUp(c.env.DB, actorOf(c), id, c.req.valid('json'));
    return c.json(updated);
  })
  .delete('/workspace/follow-ups/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy nhắc việc này.');
    await service.deleteFollowUp(c.env.DB, actorOf(c), id);
    return c.json({ ok: true });
  });
