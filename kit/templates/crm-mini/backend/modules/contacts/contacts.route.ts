import { Hono } from 'hono';
import { actorOf, parseOptionalId, parsePositiveId } from '../../core/helpers/actor';
import { validateRequestJson } from '../../core/middleware/validate.middleware';
import type { AppEnv } from '../../core/types';
import {
  CONTACT_TYPES,
  CreateContactSchema,
  CreateLabelSchema,
  CreateNoteSchema,
  UpdateContactSchema,
  UpdateLabelSchema,
  UpdateNoteSchema,
  type ContactType,
} from './contacts.schema';
import * as service from './contacts.service';

export const contactsRoutes = new Hono<AppEnv>()
  .get('/workspace/contacts', async (c) => {
    const q = c.req.query('q')?.trim() || undefined;
    const rawType = c.req.query('type');
    const type = rawType && (CONTACT_TYPES as readonly string[]).includes(rawType) ? (rawType as ContactType) : undefined;
    const labelId = parseOptionalId(c.req.query('labelId'));
    const ownerId = parseOptionalId(c.req.query('ownerId'));
    const page = Math.max(1, Number.parseInt(c.req.query('page') ?? '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(c.req.query('limit') ?? '20', 10) || 20));
    const result = await service.listContacts(c.env.DB, actorOf(c), { q, type, labelId, ownerId, page, limit });
    return c.json(result);
  })
  .post('/workspace/contacts', validateRequestJson(CreateContactSchema), async (c) => {
    const body = c.req.valid('json');
    const created = await service.createContact(c.env.DB, actorOf(c), body);
    return c.json(created, 201);
  })
  .get('/workspace/contacts/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    const contact = await service.getContact(c.env.DB, actorOf(c), id);
    return c.json(contact);
  })
  .patch('/workspace/contacts/:id', validateRequestJson(UpdateContactSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    const body = c.req.valid('json');
    const updated = await service.updateContact(c.env.DB, actorOf(c), id, body);
    return c.json(updated);
  })
  .delete('/workspace/contacts/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    await service.deleteContact(c.env.DB, actorOf(c), id);
    return c.json({ ok: true });
  })
  .get('/workspace/labels', async (c) => {
    const items = await service.listLabels(c.env.DB, actorOf(c));
    return c.json({ items });
  })
  .post('/workspace/labels', validateRequestJson(CreateLabelSchema), async (c) => {
    const body = c.req.valid('json');
    const created = await service.createLabel(c.env.DB, actorOf(c), body);
    return c.json(created, 201);
  })
  .patch('/workspace/labels/:id', validateRequestJson(UpdateLabelSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy nhãn này.');
    const body = c.req.valid('json');
    const updated = await service.updateLabel(c.env.DB, actorOf(c), id, body);
    return c.json(updated);
  })
  .delete('/workspace/labels/:id', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy nhãn này.');
    await service.deleteLabel(c.env.DB, actorOf(c), id);
    return c.json({ ok: true });
  })
  .get('/workspace/contacts/:id/notes', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    const items = await service.listNotes(c.env.DB, actorOf(c), id);
    return c.json({ items });
  })
  .post('/workspace/contacts/:id/notes', validateRequestJson(CreateNoteSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    const body = c.req.valid('json');
    const created = await service.createNote(c.env.DB, actorOf(c), id, body);
    return c.json(created, 201);
  })
  .patch('/workspace/contacts/:id/notes/:noteId', validateRequestJson(UpdateNoteSchema), async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    const noteId = parsePositiveId(c.req.param('noteId'), 'Không tìm thấy ghi chú này.');
    const body = c.req.valid('json');
    const updated = await service.updateNote(c.env.DB, actorOf(c), id, noteId, body);
    return c.json(updated);
  })
  .delete('/workspace/contacts/:id/notes/:noteId', async (c) => {
    const id = parsePositiveId(c.req.param('id'), 'Không tìm thấy khách hàng này.');
    const noteId = parsePositiveId(c.req.param('noteId'), 'Không tìm thấy ghi chú này.');
    await service.deleteNote(c.env.DB, actorOf(c), id, noteId);
    return c.json({ ok: true });
  });
