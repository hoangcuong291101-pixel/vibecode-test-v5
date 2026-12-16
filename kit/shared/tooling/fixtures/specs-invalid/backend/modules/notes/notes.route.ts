export function register(app: any) {
  app.post('/api/notes', (c: any) => c.json({}));
  app.delete('/api/notes/:id', (c: any) => c.json({}));
}
