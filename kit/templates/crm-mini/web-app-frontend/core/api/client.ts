// The ONLY place that calls fetch. Every other file talks to the server through request().
import { toast } from 'sonner';
import type { z } from 'zod';
import { INVALID_DATA, positiveIdSchema } from 'backend/contract';
import { emitDataChanged } from '../lib/refresh';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

const NETWORK_ERROR = 'Không kết nối được máy chủ. Hãy thử lại.';
const NO_WORKSPACE_MESSAGE = 'Bạn không còn quyền truy cập nhóm này.';
const workspaceIdSchema = positiveIdSchema('Nhóm không hợp lệ.');

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type RequestOptions = { workspaceId?: number };

// Shared 401 handling: when any API call (except sign-in) says the session is gone, this runs once
// (AuthGate registers it: clear the user and show the sign-in screen).
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

// Builds "?a=1&b=2" from the defined values; empty when there is nothing to send.
export function toQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

// Server errors look like { error: "<Vietnamese sentence>", code?: "no-workspace" }: throw ApiError carrying that sentence.
// code "no-workspace" (the person lost access to the team): show a toast, go back to "#/" and refresh the side bar.
export async function request<T>(method: Method, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (options.workspaceId !== undefined) {
    const workspaceId = workspaceIdSchema.safeParse(options.workspaceId);
    if (!workspaceId.success) throw new ApiError(400, workspaceId.error.issues[0].message);
    headers['x-workspace-id'] = String(workspaceId.data);
  }
  let response: Response;
  try {
    response = await fetch('/api' + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
  if (response.status === 401 && path !== '/auth/sign-in') onUnauthorized?.();
  if (!response.ok) {
    if (data.code === 'no-workspace') {
      toast.error(data.error ?? NO_WORKSPACE_MESSAGE);
      window.location.hash = '#/';
      emitDataChanged();
    }
    throw new ApiError(response.status, data.error ?? NETWORK_ERROR, data.code);
  }
  return data as T;
}

// Forms use the same schemas for inline errors. This also guards mutations that run without a form.
export async function requestJson<T>(method: Exclude<Method, 'GET'>, path: string, schema: z.ZodType, body: unknown, options?: RequestOptions): Promise<T> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? INVALID_DATA);
  return request<T>(method, path, body, options);
}
