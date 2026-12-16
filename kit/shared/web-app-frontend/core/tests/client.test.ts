import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { toast } from 'sonner';
import { ApiError, request, requestJson, setUnauthorizedHandler, toQuery } from '../api/client';
import * as refresh from '../lib/refresh';

function stubBrowser(hash = '#/teams/1') {
  const location = { hash };
  const listeners = new Map<string, Set<EventListener>>();
  const win = {
    location,
    addEventListener(type: string, fn: EventListener) {
      const set = listeners.get(type) ?? new Set<EventListener>();
      set.add(fn);
      listeners.set(type, set);
    },
    removeEventListener(type: string, fn: EventListener) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event: Event) {
      for (const fn of listeners.get(event.type) ?? []) fn(event);
      return true;
    },
  };
  vi.stubGlobal('window', win);
  return location;
}

afterEach(() => {
  setUnauthorizedHandler(null);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('toQuery', () => {
  it('formats defined non-empty params and omits empty values', () => {
    expect(toQuery({})).toBe('');
    expect(toQuery({ a: undefined, b: null, c: '' })).toBe('');
    expect(toQuery({ view: 'kanban', team: 5, q: '' })).toBe('?view=kanban&team=5');
  });
});

describe('request and requestJson', () => {
  it('sends JSON body and x-workspace-id header on valid workspaceId', async () => {
    stubBrowser();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await request<{ ok: boolean }>('POST', '/tasks', { title: 'Test' }, { workspaceId: 7 });

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith('/api/tasks', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-workspace-id': '7' },
      body: JSON.stringify({ title: 'Test' }),
      credentials: 'same-origin',
    });
  });

  it('rejects invalid workspaceId before calling fetch', async () => {
    stubBrowser();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(request('GET', '/tasks', undefined, { workspaceId: 0 })).rejects.toMatchObject({
      status: 400,
      message: 'Nhóm không hợp lệ.',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('throws ApiError(0) when fetch fails due to network error', async () => {
    stubBrowser();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    await expect(request('GET', '/health')).rejects.toMatchObject({
      status: 0,
      message: 'Không kết nối được máy chủ. Hãy thử lại.',
    });
  });

  it('handles 401 unauthorized callback except for /auth/sign-in', async () => {
    stubBrowser();
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => new Response(JSON.stringify({ error: 'Chưa đăng nhập.' }), { status: 401 })),
    );

    await expect(request('POST', '/auth/sign-in', {})).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(request('GET', '/auth/me')).rejects.toMatchObject({
      status: 401,
      message: 'Chưa đăng nhập.',
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('handles code no-workspace by showing toast, resetting hash, and emitting data change', async () => {
    const location = stubBrowser('#/teams/9');
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const dataChanged = vi.spyOn(refresh, 'emitDataChanged');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Chưa có nhóm làm việc.', code: 'no-workspace' }), { status: 403 }),
      ),
    );

    await expect(request('GET', '/workspace', undefined, { workspaceId: 9 })).rejects.toMatchObject({
      status: 403,
      message: 'Chưa có nhóm làm việc.',
      code: 'no-workspace',
    });
    expect(toastSpy).toHaveBeenCalledWith('Chưa có nhóm làm việc.');
    expect(location.hash).toBe('#/');
    expect(dataChanged).toHaveBeenCalledTimes(1);
  });

  it('requestJson validates schema client-side before sending', async () => {
    stubBrowser();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 1 }), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const schema = z.object({ name: z.string().min(1, 'Nhập tên.') });

    await expect(requestJson('POST', '/labels', schema, { name: '' })).rejects.toMatchObject({
      status: 400,
      message: 'Nhập tên.',
    });
    expect(fetchMock).not.toHaveBeenCalled();

    const created = await requestJson<{ id: number }>('POST', '/labels', schema, { name: 'Gấp' });
    expect(created).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
