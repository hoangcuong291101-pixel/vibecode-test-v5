// LAYER 3 · services: personal notes. Every call is scoped to the signed-in user.
import { normalise } from '../../core/utils/text';
import { BusinessError } from '../../core/errors';
import * as notesRepository from './note.repo';
import type { Note } from './note.repo';
import { parseId, parseSearchTerm } from '../../core/helpers/validation';
import type { CreateNoteInput, UpdateNoteInput } from './personal-notes.schema';

const NOT_FOUND = 'Không tìm thấy ghi chú này.';
export async function listNotes(db: D1Database, userId: number, q: string | undefined): Promise<{ items: Note[] }> {
  return { items: await notesRepository.listNotes(db, userId, parseSearchTerm(q)) };
}

async function loadNote(db: D1Database, userId: number, id: number): Promise<Note> {
  const note = await notesRepository.findNote(db, userId, id);
  if (!note) throw new BusinessError(404, NOT_FOUND);
  return note;
}

export async function createNote(db: D1Database, userId: number, { title, body }: CreateNoteInput): Promise<Note> {
  const id = await notesRepository.insertNote(db, userId, {
    title,
    body,
    searchText: normalise(title + ' ' + body),
    now: new Date().toISOString(),
  });
  return loadNote(db, userId, id);
}

export async function updateNote(db: D1Database, userId: number, rawId: string, parse: () => UpdateNoteInput): Promise<Note> {
  const id = parseId(rawId, NOT_FOUND);
  const current = await loadNote(db, userId, id);
  const input = parse();
  const title = input.title ?? current.title;
  const body = input.body ?? current.body;
  await notesRepository.updateNote(db, userId, id, {
    title,
    body,
    searchText: normalise(title + ' ' + body),
    now: new Date().toISOString(),
  });
  return loadNote(db, userId, id);
}

export async function deleteNote(db: D1Database, userId: number, rawId: string): Promise<void> {
  if (!(await notesRepository.deleteNote(db, userId, parseId(rawId, NOT_FOUND)))) throw new BusinessError(404, NOT_FOUND);
}

