// lib/rive/store.ts — what Rive AI remembers for a member: the CV it read, the
// jobs it found, the last rebuild and an interview in progress. It stays in
// this browser, under the member's id (lib/member/drafts.ts says what a
// sign-out keeps). The server has no copy.
import { useCallback, useSyncExternalStore } from 'react';
import { RIVE_KEY, type CvDraft } from '@/lib/member/drafts';
import type { JobChoice } from './client';
import type { RiveMatch, RiveProfile, RiveRebuild, RiveReport, RiveTurn } from './types';

export type RiveInterview = {
  /** The answer being written. */
  draft?: string;
  job: JobChoice; label: string; turns: RiveTurn[];
  next: { question: string; focus: string } | null; report: RiveReport | null;
};
export type RiveMemory = {
  /** The CV the member uploaded last. */
  profile: RiveProfile | null;
  /** It came after the CV in the CV Builder and is not in there yet. */
  uploadIsNewer: boolean;
  /** The builder's CV before an upload took its place. */
  replaced: CvDraft | null;
  matches: RiveMatch[] | null; matchedAt: string | null;
  /** The matches belong to an earlier CV or country. */
  matchesAreOld: boolean;
  /** The last rebuild, with the CV it started from. */
  rebuild: { label: string; before: CvDraft; result: RiveRebuild; used: boolean } | null;
  interview: RiveInterview | null;
  letter: { role: string; company: string; text: string } | null;
};

export const NOTHING_YET: RiveMemory = {
  profile: null, uploadIsNewer: false, replaced: null, matches: null, matchedAt: null, matchesAreOld: false,
  rebuild: null, interview: null, letter: null,
};

const loaded = new Map<string, RiveMemory>();
/** Members whose memory did not fit in the browser's storage. */
const unsaved = new Set<string>();
const watchers = new Set<() => void>();
const keyOf = (ownerId: string) => `${RIVE_KEY}:${ownerId}`;

function load(ownerId: string): RiveMemory {
  try {
    const found = JSON.parse(window.localStorage.getItem(keyOf(ownerId)) ?? 'null') as Partial<RiveMemory> | null;
    if (!found || typeof found !== 'object') return NOTHING_YET;
    return {
      profile: Array.isArray(found.profile?.experience) && Array.isArray(found.profile?.skills) ? found.profile! : null,
      matches: Array.isArray(found.matches) ? found.matches : null,
      matchedAt: found.matchedAt ?? null, matchesAreOld: found.matchesAreOld === true,
      uploadIsNewer: found.uploadIsNewer === true,
      replaced: found.replaced && typeof found.replaced === 'object' ? found.replaced : null,
      rebuild: found.rebuild?.result ? found.rebuild : null,
      interview: Array.isArray(found.interview?.turns) ? found.interview! : null,
      letter: typeof found.letter?.text === 'string' ? found.letter : null,
    };
  } catch { return NOTHING_YET; }
}

export function readRive(ownerId: string): RiveMemory {
  if (!loaded.has(ownerId)) loaded.set(ownerId, load(ownerId));
  return loaded.get(ownerId)!;
}

/** Removes all of it, when the member asks for that. */
export function forgetRive(ownerId: string): void {
  loaded.set(ownerId, NOTHING_YET);
  unsaved.delete(ownerId);
  try { window.localStorage.removeItem(keyOf(ownerId)); } catch { /* there was nothing to remove */ }
  watchers.forEach(tell => tell());
}

export function rememberRive(ownerId: string, news: Partial<RiveMemory>): void {
  // Another tab may have saved something since this one last looked.
  const now = { ...(unsaved.has(ownerId) ? readRive(ownerId) : load(ownerId)), ...news };
  loaded.set(ownerId, now);
  try { window.localStorage.setItem(keyOf(ownerId), JSON.stringify(now)); unsaved.delete(ownerId); }
  catch { unsaved.add(ownerId); /* kept until the page closes */ }
  watchers.forEach(tell => tell());
}

export function watchRive(tell: () => void): () => void {
  const otherTab = (e: StorageEvent) => {
    const ownerId = e.key?.startsWith(`${RIVE_KEY}:`) ? e.key.slice(RIVE_KEY.length + 1) : '';
    if (!ownerId || unsaved.has(ownerId)) return;
    loaded.delete(ownerId);
    tell();
  };
  watchers.add(tell);
  window.addEventListener?.('storage', otherTab);
  return () => { watchers.delete(tell); window.removeEventListener?.('storage', otherTab); };
}

export function useRive(ownerId: string): [RiveMemory, (news: Partial<RiveMemory>) => void] {
  const memory = useSyncExternalStore(watchRive, () => readRive(ownerId), () => NOTHING_YET);
  return [memory, useCallback(news => rememberRive(ownerId, news), [ownerId])];
}
