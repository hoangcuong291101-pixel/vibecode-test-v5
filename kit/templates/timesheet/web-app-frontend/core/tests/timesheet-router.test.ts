import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', () => ({
  useSyncExternalStore: (subscribe: (onChange: () => void) => () => void, getSnapshot: () => string) => {
    const unsub = subscribe(() => {});
    unsub();
    return getSnapshot();
  },
}));

import { navigate, useHashRoute } from '../router';

const originalWindow = globalThis.window;

afterEach(() => {
  globalThis.window = originalWindow;
});

describe('router', () => {
  it('navigate updates window.location.hash and useHashRoute reads it with fallback', () => {
    const addEventListener = vi.fn();
    const removeEventListener = vi.fn();
    let hash = '';
    const fakeWindow = {
      location: {
        get hash() {
          return hash;
        },
        set hash(next: string) {
          hash = next.startsWith('#') ? next : `#${next}`;
        },
      },
      addEventListener,
      removeEventListener,
    };
    globalThis.window = fakeWindow as unknown as Window & typeof globalThis;

    expect(useHashRoute('/home')).toBe('/home');
    expect(addEventListener).toHaveBeenCalledWith('hashchange', expect.any(Function));
    expect(removeEventListener).toHaveBeenCalledWith('hashchange', expect.any(Function));

    navigate('/records');
    expect(fakeWindow.location.hash).toBe('#/records');
    expect(useHashRoute('/home')).toBe('/records');
  });
});
