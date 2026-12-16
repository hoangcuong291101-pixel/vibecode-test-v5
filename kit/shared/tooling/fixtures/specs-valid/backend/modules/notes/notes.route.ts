export function register(app: any) {
  app.post('/api/notes', (c: any) => c.json({}));
  app.get('/api/notes/:id', (c: any) => c.json({}));
}
