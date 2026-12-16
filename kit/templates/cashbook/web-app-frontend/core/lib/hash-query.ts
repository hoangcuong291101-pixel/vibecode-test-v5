import { useCallback, useMemo } from 'react';
import { navigate, useRoute } from '../router';

export function useHashQuery() {
  const { path, query } = useRoute();

  const setQuery = useCallback(
    (patch: Record<string, string | null | undefined>, replace = true) => {
      navigate(path, patch, replace);
    },
    [path],
  );

  return useMemo(() => ({ path, query, setQuery }), [path, query, setQuery]);
}
