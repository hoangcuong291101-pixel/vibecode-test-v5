import { useEffect, useRef } from 'react';

// A tiny event bus: any screen calls emitDataChanged() after it changes data, and anything that shows
// counts or lists (side bar badges, other screens) listens with useDataChanged() and reloads.
const EVENT_NAME = 'team-checklist:data-changed';

export function emitDataChanged(): void {
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function useDataChanged(callback: () => void): void {
  const latest = useRef(callback);
  useEffect(() => {
    latest.current = callback;
  });
  useEffect(() => {
    const listener = () => latest.current();
    window.addEventListener(EVENT_NAME, listener);
    return () => window.removeEventListener(EVENT_NAME, listener);
  }, []);
}
