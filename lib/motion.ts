// One switch for everything on the site that keeps moving: the logo in the bar,
// the people behind the landing page's rings, the closing sea and the mark
// behind the footer. CSS reads data-motion on <html>. The choice stays on this
// device, and app/layout.tsx applies it before the first paint.
import { useSyncExternalStore } from 'react';

const KEY = 'rt-motion';
const listeners = new Set<() => void>();
const isOff = () => document.documentElement.dataset.motion === 'off';

function show(off: boolean) {
  if (off) document.documentElement.dataset.motion = 'off';
  else delete document.documentElement.dataset.motion;
  listeners.forEach(tell => tell());
}

// Pressed in another tab. No key means all storage was cleared.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', ({ key, newValue }) => { if (key === KEY || key === null) show(newValue === 'off'); });
}

export function setMotionOff(off: boolean) {
  show(off);
  try {
    if (off) localStorage.setItem(KEY, 'off');
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked (private windows, some in-app browsers): holds for this page only */ }
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
}

export const useMotionOff = () => useSyncExternalStore(subscribe, isOff, () => false);
