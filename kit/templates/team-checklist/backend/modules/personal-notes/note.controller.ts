// LAYER 2 · controllers: personal notes of the signed-in user.
import * as notesService from './note.service';
import { currentUser, idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx, JsonCtx } from '../../core/middleware/validate.middleware';
import type { CreateNoteInput, UpdateNoteInput } from './personal-notes.schema';

export async function listNotes(c: Ctx) {
  return c.json(await notesService.listNotes(c.env.DB, currentUser(c), c.req.query('q')));
}

export async function createNote(c: JsonCtx<CreateNoteInput>) {
  return c.json(await notesService.createNote(c.env.DB, currentUser(c), c.req.valid('json')), 201);
}

export async function updateNote(c: DeferredJsonCtx<UpdateNoteInput>) {
  return c.json(await notesService.updateNote(c.env.DB, currentUser(c), idParam(c), c.req.valid('json')));
}

export async function deleteNote(c: Ctx) {
  await notesService.deleteNote(c.env.DB, currentUser(c), idParam(c));
  return c.json({ ok: true });
}

