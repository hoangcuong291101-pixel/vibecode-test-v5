/// <reference types="@cloudflare/workers-types" />

type BlobPart = BufferSource | Blob | string;

declare namespace Cloudflare {
  interface GlobalProps {
    mainModule: typeof import('./core/app');
  }
  interface Env {
    DB: D1Database;
    ASSETS: Fetcher;
    APP_NOW?: string;
    TEST_MODE?: string;
  }
}

declare module 'cloudflare:test' {
  export interface D1Migration {
    name: string;
    queries: string[];
  }
  export function applyD1Migrations(db: D1Database, migrations: D1Migration[]): Promise<void>;
  export const env: Cloudflare.Env;
}

declare module '*.sql' {
  const sql: string;
  export default sql;
}
