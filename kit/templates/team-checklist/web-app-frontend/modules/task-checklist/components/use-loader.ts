import { useCallback, useEffect, useRef, useState } from 'react';
import { useDataChanged } from '../../../core/lib/refresh';

type LoaderState<T> = { key: string; data?: T; error?: string };

// How long a first load may take before a skeleton is worth showing (fast loads never flash one).
export const SKELETON_DELAY_MS = 150;

// True only after `active` has been true for `delay` ms.
export function useDelayedFlag(active: boolean, delay: number = SKELETON_DELAY_MS): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setElapsed(true), delay);
    return () => {
      window.clearTimeout(timer);
      setElapsed(false);
    };
  }, [active, delay]);
  return active && elapsed;
}

// Loads data when `key` changes (put every filter into the key) and reloads quietly after any emitDataChanged().
// Old data stays on screen while a new key loads, so a screen never flashes back to a skeleton:
//   loading      no data at all yet (first load): show a skeleton, but only when showSkeleton is true (after ~150 ms)
//   refreshing   data of the previous key is still shown while the new key loads: dim it a little (see RefreshArea)
export function useLoader<T>(load: () => Promise<T>, key: string) {
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const [state, setState] = useState<LoaderState<T>>({ key: '' });
  const seq = useRef(0);

  const run = useCallback((forKey: string) => {
    const id = ++seq.current;
    loadRef.current().then(
      (data) => {
        if (id === seq.current) setState({ key: forKey, data });
      },
      (error: unknown) => {
        if (id !== seq.current) return;
        const message = error instanceof Error ? error.message : 'Không tải được dữ liệu.';
        setState((prev) => ({ key: forKey, data: prev.key === forKey ? prev.data : undefined, error: message }));
      },
    );
  }, []);

  useEffect(() => {
    run(key);
    return () => {
      seq.current += 1;
    };
  }, [key, run]);

  useDataChanged(() => run(key));

  const fresh = state.key === key;
  // Data of another key is kept (never null/undefined placeholders) until the new key answers.
  const data = fresh ? state.data : (state.data ?? undefined);
  const loading = !fresh && data === undefined;
  const showSkeleton = useDelayedFlag(loading);
  const retry = () => {
    setState({ key: '' });
    run(key);
  };
  return {
    data,
    error: fresh && state.data === undefined ? state.error : undefined,
    loading,
    showSkeleton,
    refreshing: !fresh && data !== undefined,
    retry,
  };
}
