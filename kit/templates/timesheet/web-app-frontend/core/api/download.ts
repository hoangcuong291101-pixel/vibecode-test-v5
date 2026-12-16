// File download (CSV) with the same session; the file name comes from Content-Disposition.
// Kept next to the shared client (core/api is the only place that calls fetch).
import { ApiError, request } from './client';

const NETWORK_ERROR = 'Không kết nối được máy chủ. Hãy thử lại.';

export async function download(path: string): Promise<{ blob: Blob; filename: string; rows: number }> {
  let response: Response;
  try {
    response = await fetch('/api' + path, { credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, NETWORK_ERROR);
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    // Session gone: let the shared client run its 401 handler (AuthGate shows the sign-in screen).
    if (response.status === 401) await request('GET', '/auth/me').catch(() => undefined);
    throw new ApiError(response.status, data.error ?? NETWORK_ERROR);
  }
  const filename = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1] ?? 'export.csv';
  return { blob: await response.blob(), filename, rows: Number(response.headers.get('x-export-row-count') ?? 0) };
}
