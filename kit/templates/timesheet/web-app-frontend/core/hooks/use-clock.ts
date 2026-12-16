import { useEffect, useState } from 'react';
import { dtMin, minToDt } from 'backend/contract';

// Shop time comes from the server (it may be a demo date); the page keeps it ticking from there.
let base = { server: 0, local: 0 };
export function setServerNow(stamp: string): void {
  base = { server: dtMin(stamp), local: Date.now() };
}
export const nowStamp = (): string => minToDt(base.server + Math.floor((Date.now() - base.local) / 60000));
export const todayDate = (): string => nowStamp().slice(0, 10);

// Re-renders every 15 seconds with the current 'YYYY-MM-DDTHH:mm'.
export function useClock(): string {
  const [now, setNow] = useState(nowStamp);
  useEffect(() => {
    const timer = setInterval(() => setNow(nowStamp()), 15000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
