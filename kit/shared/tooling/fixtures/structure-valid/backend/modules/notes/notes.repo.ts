export function searchNotes(db: any, q: string) {
  return db.prepare('SELECT id, title FROM notes WHERE instr(lower(title), lower(?)) > 0').bind(q).all();
}
