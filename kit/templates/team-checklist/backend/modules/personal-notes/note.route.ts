import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as personal from './note.controller';
import { deferJsonValidation, validateRequestJson, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { createNoteSchema, updateNoteSchema } from './personal-notes.schema';

export const noteRoutes = new Hono<AppEnv>()
  .get('/notes', personal.listNotes)
  .post('/notes', validateRequestJson(createNoteSchema), personal.createNote)
  .patch('/notes/:id', deferJsonValidation(updateNoteSchema), personal.updateNote)
  .delete('/notes/:id', validateEmptyBody, personal.deleteNote);

