import { createNoteSchema, updateNoteSchema } from 'backend/contract';
import { request, requestJson, toQuery } from '../../core/api/client';
import type { Note, Ok } from '../../core/api/types';

export const listNotes = (q?: string) => request<{ items: Note[] }>('GET', `/notes${toQuery({ q })}`).then((result) => result.items);

export const createNote = (input: { title: string; body: string }) => requestJson<Note>('POST', '/notes', createNoteSchema, input);

export const updateNote = (noteId: number, input: { title: string; body: string }) =>
  requestJson<Note>('PATCH', `/notes/${noteId}`, updateNoteSchema, input);

export const deleteNote = (noteId: number) => request<Ok>('DELETE', `/notes/${noteId}`);
