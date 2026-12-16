export function register(app: any) {
  app.post('/api/notes', async (c: any) => {
    const body = await c.req.json();
    return c.json(body);
  });
}
