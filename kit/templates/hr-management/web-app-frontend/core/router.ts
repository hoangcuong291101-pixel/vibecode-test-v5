import { parseOptionalId } from 'backend/contract';
import { useMemo, useSyncExternalStore } from 'react';

// Hash routes: "#/teams/5?tab=members&task=12&ws=5".
//   #/sign-in  #/sign-up  #/  #/notes  #/notifications  #/search?q=  #/account
//   #/teams/<id>  with query tab=members|settings (tab=roles still opens members)
// Query on every list route: task=<taskId> opens the detail sheet, ws=<workspaceId> says which team the task belongs to.
// Hash routing keeps the app working on any static host and from a double-clicked file.
function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readHash(): string {
  return window.location.hash.replace(/^#/, '');
}

function splitHash(hash: string): { path: string; search: string } {
  const at = hash.indexOf('?');
  return at < 0 ? { path: hash, search: '' } : { path: hash.slice(0, at), search: hash.slice(at + 1) };
}

export type Route = { path: string; query: URLSearchParams };
export type QueryUpdates = Record<string, string | number | null | undefined>;

// Current route. `path` falls back to "/" when the hash is empty.
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, readHash);
  return useMemo(() => {
    const { path, search } = splitHash(hash);
    return { path: path || '/', query: new URLSearchParams(search) };
  }, [hash]);
}

// Whole "path?query" string. Falls back to defaultPath when the hash is empty.
export function useHashRoute(defaultPath: string): string {
  const hash = useSyncExternalStore(subscribe, readHash);
  return hash || defaultPath;
}

export function buildHash(path: string, params: QueryUpdates = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

export function navigate(path: string, params?: QueryUpdates, replace = false): void {
  if (replace) window.location.replace(`#${buildHash(path, params)}`);
  else window.location.hash = buildHash(path, params);
}

// Changes query keys on the current route; null, undefined or "" removes a key.
// `replace` rewrites the history entry (use it for filters, so Back does not step through every keystroke).
export function setQuery(updates: QueryUpdates, options: { replace?: boolean } = {}): void {
  const { path, search } = splitHash(readHash());
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === '') params.delete(key);
    else params.set(key, String(value));
  }
  const text = params.toString();
  const next = `#${path || '/'}${text ? `?${text}` : ''}`;
  if (options.replace) window.location.replace(next);
  else window.location.hash = next;
}

// "/teams/5" -> 5, anything else -> null.
export function matchTeamPath(path: string): number | null {
  const match = /^\/teams\/(\d+)\/?$/.exec(path);
  return parseOptionalId(match?.[1]) ?? null;
}

// Detail sheet: ?task=<id>&ws=<workspaceId>. Closing removes both keys.
export function openTask(taskId: number, workspaceId: number): void {
  setQuery({ task: taskId, ws: workspaceId });
}

export function closeTask(): void {
  setQuery({ task: null, ws: null }, { replace: true });
}
