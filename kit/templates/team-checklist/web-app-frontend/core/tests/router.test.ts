import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildHash, closeTask, matchTeamPath, navigate, openTask, setQuery } from '../router';

function stubWindow(initialHash = '') {
  let hash = initialHash;
  const replace = vi.fn((next: string) => {
    hash = next;
  });
  const loc = {
    get hash() {
      return hash;
    },
    set hash(next: string) {
      hash = next.startsWith('#') ? next : `#${next}`;
    },
    replace,
  };
  vi.stubGlobal('window', { location: loc });
  return { getHash: () => hash, replace };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('router helpers', () => {
  it('buildHash formats path and omits null, undefined, and empty string params', () => {
    expect(buildHash('/notes')).toBe('/notes');
    expect(buildHash('/search', { q: '', tab: null, page: undefined })).toBe('/search');
    expect(buildHash('/teams/5', { tab: 'members', task: 12, ws: 5, empty: '' })).toBe(
      '/teams/5?tab=members&task=12&ws=5',
    );
  });

  it('matchTeamPath extracts positive team id and rejects invalid paths', () => {
    expect(matchTeamPath('/teams/5')).toBe(5);
    expect(matchTeamPath('/teams/42/')).toBe(42);
    expect(matchTeamPath('/teams/0')).toBeNull();
    expect(matchTeamPath('/teams/-1')).toBeNull();
    expect(matchTeamPath('/teams/abc')).toBeNull();
    expect(matchTeamPath('/teams/5/settings')).toBeNull();
    expect(matchTeamPath('/')).toBeNull();
  });

  it('navigate sets hash or calls location.replace', () => {
    const win = stubWindow('#/');
    navigate('/teams/3', { tab: 'settings' });
    expect(win.getHash()).toBe('#/teams/3?tab=settings');
    expect(win.replace).not.toHaveBeenCalled();

    navigate('/notifications', undefined, true);
    expect(win.replace).toHaveBeenCalledWith('#/notifications');
    expect(win.getHash()).toBe('#/notifications');
  });

  it('setQuery updates, deletes, and falls back to root path', () => {
    const win = stubWindow('');
    setQuery({ view: 'kanban', team: 2 });
    expect(win.getHash()).toBe('#/?view=kanban&team=2');

    setQuery({ view: null, team: '', q: 'abc' }, { replace: true });
    expect(win.replace).toHaveBeenCalledWith('#/?q=abc');
    expect(win.getHash()).toBe('#/?q=abc');
  });

  it('openTask and closeTask manage task and ws query params', () => {
    const win = stubWindow('#/teams/5?tab=tasks');
    openTask(99, 5);
    expect(win.getHash()).toBe('#/teams/5?tab=tasks&task=99&ws=5');

    closeTask();
    expect(win.replace).toHaveBeenCalledWith('#/teams/5?tab=tasks');
    expect(win.getHash()).toBe('#/teams/5?tab=tasks');
  });
});
