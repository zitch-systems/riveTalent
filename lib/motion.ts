// One switch for everything on the site that keeps moving: the ripples at the
// top, the logo in the bar, the mark behind the footer and the closing sea.
// CSS reads data-motion on <html>. The choice stays on this device.
import { useSyncExternalStore } from 'react';

const KEY = 'rt-motion';
const listeners = new Set<() => void>();
const isOff = () => document.documentElement.dataset.motion === 'off';

function show(off: boolean) {
  if (off) document.documentElement.dataset.motion = 'off';
  else delete document.documentElement.dataset.motion;
}

// Storage can be blocked (private windows, some in-app browsers).
if (typeof window !== 'undefined') {
  try { show(localStorage.getItem(KEY) === 'off'); } catch { /* moves, as by default */ }
}

export function setMotionOff(off: boolean) {
  show(off);
  try {
    if (off) localStorage.setItem(KEY, 'off');
    else localStorage.removeItem(KEY);
  } catch { /* holds for this page only */ }
  listeners.forEach(tell => tell());
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => { listeners.delete(tell); };
}

export const useMotionOff = () => useSyncExternalStore(subscribe, isOff, () => false);
