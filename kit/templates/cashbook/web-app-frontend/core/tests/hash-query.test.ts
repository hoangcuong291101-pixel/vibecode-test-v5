import { describe, expect, it, vi } from 'vitest';

const navigateMock = vi.fn();
vi.mock('../router', () => ({
  useRoute: () => ({ path: '/transactions', query: new URLSearchParams('month=2026-04') }),
  navigate: (...args: unknown[]) => navigateMock(...args),
}));

vi.mock('react', () => ({
  useCallback: <T>(fn: T) => fn,
  useMemo: <T>(fn: () => T) => fn(),
}));

import { useHashQuery } from '../lib/hash-query';

describe('useHashQuery', () => {
  it('returns current path, query, and setQuery calling navigate with replace=true by default', () => {
    const { path, query, setQuery } = useHashQuery();
    expect(path).toBe('/transactions');
    expect(query.get('month')).toBe('2026-04');

    setQuery({ page: '2' });
    expect(navigateMock).toHaveBeenCalledWith('/transactions', { page: '2' }, true);

    setQuery({ page: '3' }, false);
    expect(navigateMock).toHaveBeenCalledWith('/transactions', { page: '3' }, false);
  });
});
