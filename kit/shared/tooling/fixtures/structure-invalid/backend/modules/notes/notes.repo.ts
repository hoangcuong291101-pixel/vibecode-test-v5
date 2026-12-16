export function badSearch(db: any, q: string) {
  db.prepare("SELECT * FROM notes WHERE title LIKE '%' || ? || '%'").bind(q).all();
  return db.prepare(`SELECT * FROM notes WHERE id = ${q}`).all();
}
