import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request, setUnauthorizedHandler } from '../api/client';
import { download } from '../api/download';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  setUnauthorizedHandler(null);
  vi.restoreAllMocks();
});

describe('api client', () => {
  it('returns parsed JSON on success and sends JSON body when provided', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchMock as typeof fetch;

    const data = await request<{ ok: boolean }>('POST', '/people', { fullName: 'A' });
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith('/api/people', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ fullName: 'A' }),
      credentials: 'same-origin',
    });
  });

  it('throws ApiError(0) on network failure', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;

    await expect(request('GET', '/clock')).rejects.toEqual(new ApiError(0, 'Không kết nối được máy chủ. Hãy thử lại.'));
  });

  it('invokes onUnauthorized on 401 except for /auth/sign-in', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'Hết phiên.' }), { status: 401 })) as typeof fetch;

    await expect(request('POST', '/auth/sign-in', {})).rejects.toMatchObject({ status: 401, message: 'Hết phiên.' });
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(request('GET', '/clock')).rejects.toMatchObject({ status: 401, message: 'Hết phiên.' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('downloads CSV with filename and row count, and handles errors and 401', async () => {
    globalThis.fetch = vi.fn(async () => new Response('a,b\r\n1,2\r\n', {
      status: 200,
      headers: {
        'content-disposition': 'attachment; filename="bang-cong-2026-11.csv"',
        'x-export-row-count': '6',
      },
    })) as typeof fetch;

    const res = await download('/exports/attendance.csv?period=2026-11');
    expect(res.filename).toBe('bang-cong-2026-11.csv');
    expect(res.rows).toBe(6);
    expect(await res.blob.text()).toBe('a,b\r\n1,2\r\n');

    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'Bạn cần đăng nhập.' }), { status: 401 })) as typeof fetch;
    await expect(download('/exports/payroll.csv?period=2026-11')).rejects.toMatchObject({ status: 401, message: 'Bạn cần đăng nhập.' });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    globalThis.fetch = vi.fn(async () => {
      throw new Error('offline');
    }) as typeof fetch;
    await expect(download('/exports/payroll.csv?period=2026-11')).rejects.toEqual(new ApiError(0, 'Không kết nối được máy chủ. Hãy thử lại.'));
  });
});
