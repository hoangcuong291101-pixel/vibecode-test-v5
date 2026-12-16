import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export type SmokeRouteInput =
  | string
  | {
      path: string;
      samplePath?: string;
      sampleParams?: Record<string, string | number>;
      auth?: boolean;
      name?: string;
    };

export type ResolvedSmokeRoute = {
  pattern: string;
  resolvedPath: string;
  url: string;
  auth: boolean;
  slug: string;
};

const PUBLIC_PATHS = new Set(['/sign-in', '/sign-up']);

function normalizeEntry(entry: SmokeRouteInput, globalParams: Record<string, string | number>): ResolvedSmokeRoute {
  const item = typeof entry === 'string' ? { path: entry } : entry;
  const params: Record<string, string | number> = { ...globalParams, ...(item.sampleParams ?? {}) };

  let resolvedPath = item.samplePath ?? item.path;
  resolvedPath = resolvedPath.replace(/:([a-zA-Z0-9_]+)/g, (_, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing sample param "${key}" for dynamic route "${item.path}"`);
    }
    return String(value);
  });

  const cleanPath = resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`;
  const useHash = process.env.SMOKE_HASH_ROUTING !== 'false';
  const url = useHash ? `/#${cleanPath}` : cleanPath;
  const auth = item.auth ?? !PUBLIC_PATHS.has(item.path.split('?')[0]);

  const rawSlug = item.name ?? cleanPath.replace(/^\/+/, '').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const slug = rawSlug || 'home';

  return {
    pattern: item.path,
    resolvedPath: cleanPath,
    url,
    auth,
    slug,
  };
}

export function loadSmokeRoutes(): ResolvedSmokeRoute[] {
  const globalParams: Record<string, string | number> = process.env.SMOKE_SAMPLE_PARAMS
    ? (JSON.parse(process.env.SMOKE_SAMPLE_PARAMS) as Record<string, string | number>)
    : {};

  let rawEntries: SmokeRouteInput[] | undefined;

  if (process.env.SMOKE_ROUTES) {
    rawEntries = JSON.parse(process.env.SMOKE_ROUTES) as SmokeRouteInput[];
  } else if (process.env.SMOKE_ROUTES_FILE) {
    const filePath = resolve(process.cwd(), process.env.SMOKE_ROUTES_FILE);
    rawEntries = JSON.parse(readFileSync(filePath, 'utf8')) as SmokeRouteInput[];
  } else {
    const projectRoot = process.env.SMOKE_PROJECT_DIR ? resolve(process.env.SMOKE_PROJECT_DIR) : process.cwd();
    const candidates = [
      join(projectRoot, 'web-app-frontend', 'core', 'routes.ts'),
      join(projectRoot, 'web-app-frontend', 'core', 'routes.js'),
    ];
    const found = candidates.find((candidate) => existsSync(candidate));
    if (!found) {
      throw new Error(
        `Could not find core/routes.ts in ${projectRoot}. Provide SMOKE_ROUTES or SMOKE_ROUTES_FILE env var.`,
      );
    }
    const script = `import * as m from ${JSON.stringify(pathToFileURL(found).href)}; process.stdout.write(JSON.stringify(m.routes ?? m.default ?? []));`;
    const stdout = execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
    rawEntries = JSON.parse(stdout) as SmokeRouteInput[];
  }

  if (!Array.isArray(rawEntries) || rawEntries.length === 0) {
    throw new Error('Smoke route list is empty.');
  }

  return rawEntries.map((entry) => normalizeEntry(entry, globalParams));
}
