// After a change on any screen, the shell refreshes its badges and the bell (no shared store needed).
const EVENT = 'timesheet:changed';
export const emitChanged = (): void => { window.dispatchEvent(new Event(EVENT)); };
export function onChanged(handler: () => void): () => void {
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
