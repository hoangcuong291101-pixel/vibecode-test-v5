export type Mode = 'light' | 'dark';

const STORAGE_KEY = 'mode';

// Storage can throw (file://, sandboxed iframes, private mode): never let that break the page.
function readStoredMode(): Mode | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}

export function getMode(): Mode {
  return document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light';
}

export function setMode(mode: Mode): void {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Not persisted; the mode still applies for this visit.
  }
}

// Stored choice first, otherwise light (the template default; dark is opt-in from Tài khoản).
export function initMode(): void {
  document.documentElement.dataset.mode = readStoredMode() ?? 'light';
}
