'use client';
import { useSyncExternalStore } from 'react';

// The current minute, shared by every clock on the landing page. Returns 0
// while the server HTML is being hydrated, so clocks fill in without a
// mismatch, then ticks on the minute and catches up when a tab wakes.
function subscribe(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  const arm = () => {
    timer = setTimeout(() => { onChange(); arm(); }, 60_000 - (Date.now() % 60_000) + 40);
  };
  arm();
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

const currentMinute = () => Math.floor(Date.now() / 60_000);
const notYet = () => 0;

/** Milliseconds at the start of the current minute, or 0 before hydration. */
export function useMinute(): number {
  return useSyncExternalStore(subscribe, currentMinute, notYet) * 60_000;
}
