import { Hono } from 'hono';
import { actorOf, parseOptionalId, parsePositiveId } from '../../core/helpers/actor';
import { validateRequestJson } from '../../core/middleware/validate.middleware';
import type { AppEnv } from '../../core/types';
import {
  CreateCommentSchema,
  CreateDealSchema,
  CreateStageSchema,
  MoveDealSchema,
  ReorderStagesSchema,
  UpdateCommentSchema,
  UpdateDealSchema,
  UpdateStageSchema,
} from './deals.schema';
import * as service from './deals.service';

export const dealsRoutes = new Hono<AppEnv>()
  .get('/workspace/deal-stages', async (c) => {
    const items = await service.listStages(c.env.DB, actorOf(c));
    return c.json({ items });
  })
  .post('/workspace/deal-stages', validateRequestJson(CreateStageSchema), async (c) => {
    const created = await service.createStage(c.env.DB, actorOf(c), c.req.valid('json'));
    return c.json(created, 201);
  })
  .put('/workspace/deal-stages/reorder', validateRequestJson(ReorderStagesSchema), async (c) => {
    const items = await service.reorderStages(c.env.DB, actorOf(c), c.req.valid('json'));
    return c.json({ items });
  })
  .patch('/workspace/deal-stages/:id', validateRequestJson(UpdateStageSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy giai đoạn này.');
    const updated = await service.updateStage(c.env.DB, actorOf(c), id, c.req.valid('json'));
    return c.json(updated);
  })
  .delete('/workspace/deal-stages/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy giai đoạn này.');
    await service.deleteStage(c.env.DB, actorOf(c), id);
    return c.json({ ok: true });
  })
  .get('/workspace/deals/board', async (c) => {
    const q = c.req.query('q')?.trim() || undefined;
    const ownerId = parseOptionalId(c.req.query('ownerId'));
    const columns = await service.getBoard(c.env.DB, actorOf(c), { q, ownerId });
    return c.json({ columns });
  })
  .get('/workspace/contacts/:contactId/deals', async (c) => {
    const contactId = parsePositiveId(c.req.param('contactId'), 'Không tìm thấy khách hàng này.');
    const items = await service.listByContact(c.env.DB, actorOf(c), contactId);
    return c.json({ items });
  })
  .post('/workspace/deals', validateRequestJson(CreateDealSchema), async (c) => {
    const created = await service.createDeal(c.env.DB, actorOf(c), c.req.valid('json'));
    return c.json(created, 201);
  })
  .get('/workspace/deals/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const deal = await service.getDeal(c.env.DB, actorOf(c), id);
    return c.json(deal);
  })
  .patch('/workspace/deals/:id', validateRequestJson(UpdateDealSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const updated = await service.updateDeal(c.env.DB, actorOf(c), id, c.req.valid('json'));
    return c.json(updated);
  })
  .post('/workspace/deals/:id/move', validateRequestJson(MoveDealSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const moved = await service.moveDeal(c.env.DB, actorOf(c), id, c.req.valid('json'));
    return c.json(moved);
  })
  .delete('/workspace/deals/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    await service.deleteDeal(c.env.DB, actorOf(c), id);
    return c.json({ ok: true });
  })
  .get('/workspace/deals/:id/comments', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const items = await service.listComments(c.env.DB, actorOf(c), id);
    return c.json({ items });
  })
  .post('/workspace/deals/:id/comments', validateRequestJson(CreateCommentSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const created = await service.createComment(c.env.DB, actorOf(c), id, c.req.valid('json'));
    return c.json(created, 201);
  })
  .patch('/workspace/deals/:id/comments/:commentId', validateRequestJson(UpdateCommentSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const commentId = parsePositiveId(c.req.param('commentId'), 'Không tìm thấy bình luận này.');
    const updated = await service.updateComment(c.env.DB, actorOf(c), id, commentId, c.req.valid('json'));
    return c.json(updated);
  })
  .delete('/workspace/deals/:id/comments/:commentId', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy cơ hội này.');
    const commentId = parsePositiveId(c.req.param('commentId'), 'Không tìm thấy bình luận này.');
    await service.deleteComment(c.env.DB, actorOf(c), id, commentId);
    return c.json({ ok: true });
  });
