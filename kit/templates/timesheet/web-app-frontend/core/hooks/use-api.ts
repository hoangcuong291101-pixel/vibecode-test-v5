import { useCallback, useEffect, useState } from 'react';
import { request } from '../api/client';

// GET data for a screen. reload() fetches again (after a change); stale answers are ignored.
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; error: string; loading: boolean }>({ data: null, error: '', loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let active = true;
    setState(current => ({ ...current, loading: true, error: '' }));
    request<T>('GET', path).then(
      data => { if (active) setState({ data, error: '', loading: false }); },
      (error: Error) => { if (active) setState(current => ({ ...current, error: error.message, loading: false })); },
    );
    return () => { active = false; };
  }, [path, version]);
  const reload = useCallback(() => setVersion(n => n + 1), []);
  return { ...state, reload };
}
