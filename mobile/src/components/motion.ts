// src/components/motion.ts — the OS "reduce motion" setting, read once and
// shared. Loaders and entrance animations check it so that people who turn
// motion off get a still interface (design system: honour reduced motion).
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

// null until the first read resolves (a few ms after launch).
let current: boolean | null = null;
let started = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function start() {
  if (started) return;
  started = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then((value) => {
      current = value;
      emit();
    })
    .catch(() => {
      current = false;
      emit();
    });
  AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
    current = value;
    emit();
  });
}

function subscribe(listener: () => void) {
  start();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot() {
  return current;
}

/** Current value without subscribing: true, false, or null while unknown. */
export function getReduceMotion(): boolean | null {
  start();
  return current;
}

/**
 * True when the user asked the OS to reduce motion, false when not, and null
 * while the setting is still being read. Treat null as "do not start a
 * looping animation yet".
 */
export function useReduceMotion(): boolean | null {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
