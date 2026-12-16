import { currentUser } from '../auth/index';
import { noteSchema } from './notes.schema';

export function register(app: any, validate: any) {
  app.post('/api/notes', validate(noteSchema), (c: any) => c.json({ user: currentUser() }));
}
