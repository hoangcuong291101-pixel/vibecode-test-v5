import { noteSchema } from 'backend/contract';
export function NoteCard() {
  return noteSchema ? 'card' : '';
}
