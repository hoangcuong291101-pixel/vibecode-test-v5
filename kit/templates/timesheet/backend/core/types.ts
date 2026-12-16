// What the Worker receives from Cloudflare (declared in wrangler.jsonc).
export type Bindings = {
  DB: D1Database;
  ASSETS: Fetcher;
  // R2 bucket for images (avatars and comment pictures), see be/lib/storage.ts.
  FILES: R2Bucket;
};

// Per-request values that middleware can share with later layers.
export type Variables = {
  userId?: number;
  // Set by workspaceMiddleware on routes scoped by the X-Workspace-Id header.
  workspaceId?: number;
  workspaceRole?: 'owner' | 'manager' | 'member';
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
