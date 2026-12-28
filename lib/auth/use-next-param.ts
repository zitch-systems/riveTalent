'use client';
// lib/auth/use-next-param.ts
import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** `path` with this page's `?next=` carried over, so switching between log in and sign up keeps the job someone came from. */
export function useWithNext(path: string): string {
  const next = useSyncExternalStore(
    never,
    () => new URLSearchParams(window.location.search).get('next'),
    () => null, // unknown on the server
  );
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
