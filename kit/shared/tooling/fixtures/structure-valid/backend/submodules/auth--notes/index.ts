import { currentUser } from '../../modules/auth/index';
import { noteSchema } from '../../modules/notes/index';
export function registerAuthNotes() {
  return { currentUser, noteSchema };
}
