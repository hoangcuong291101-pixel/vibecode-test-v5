// What the Worker receives from Cloudflare (declared in wrangler.jsonc).
export type Bindings = {
  DB: D1Database;
  ASSETS: Fetcher;
  FILES: R2Bucket;
  // Optional fake "now" for demos and tests: 'YYYY-MM-DD' (that day, real time) or 'YYYY-MM-DDTHH:mm' (frozen).
  APP_NOW?: string;
  // Tests only: lets a request choose its own "now" with the x-test-now header.
  TEST_MODE?: string;
};

export type SessionUser = { id: number; role: 'admin' | 'employee'; employeeId: number | null };

// Per-request values that middleware can share with later layers.
export type Variables = {
  userId?: number;
  user?: SessionUser;
  // Shop time of this request, 'YYYY-MM-DDTHH:mm'.
  now: string;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
