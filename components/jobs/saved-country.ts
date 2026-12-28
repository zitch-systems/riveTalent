'use client';
// Where the visitor said they live, kept in this browser only (never sent to
// our servers). Set when they pick a country in "I live in"; read by the jobs
// page to offer a one-tap filter, by job cards and by the job page answer.
import { useSyncExternalStore } from 'react';
import { SAVED_COUNTRY_KEY, openToCountry, type OpenToCountry } from '@/lib/jobs/open-to';

const listeners = new Set<() => void>();

function read(): string | null {
  try { return window.localStorage.getItem(SAVED_COUNTRY_KEY); } catch { return null; }
}

export function saveCountry(slug: string | null) {
  try {
    if (slug && openToCountry(slug)) window.localStorage.setItem(SAVED_COUNTRY_KEY, slug);
    else window.localStorage.removeItem(SAVED_COUNTRY_KEY);
  } catch { /* storage blocked: the choice simply is not remembered */ }
  listeners.forEach(fn => fn());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => { if (e.key === SAVED_COUNTRY_KEY) fn(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(fn); window.removeEventListener('storage', onStorage); };
}

/** The saved country, or null. Always null during server rendering and hydration. */
export function useSavedCountry(): OpenToCountry | null {
  const slug = useSyncExternalStore(subscribe, read, () => null);
  return openToCountry(slug);
}
