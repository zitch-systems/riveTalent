// lib/rive/store.ts — what Rive AI remembers for a member: the CV it read, the
// jobs it found, the last rebuild and an interview in progress. It stays in
// this browser, under the member's id (lib/member/drafts.ts says what a
// sign-out keeps). The server has no copy.
import { useCallback, useSyncExternalStore } from 'react';
import { RIVE_KEY, type CvDraft } from '@/lib/member/drafts';
import type { JobChoice } from './client';
import type { RiveMatch, RiveProfile, RiveRebuild, RiveReport, RiveTurn } from './types';

export type RiveInterview = {
  job: JobChoice; label: string; turns: RiveTurn[];
  next: { question: string; focus: string } | null; report: RiveReport | null;
};
export type RiveMemory = {
  profile: RiveProfile | null;
  matches: RiveMatch[] | null; matchedAt: string | null;
  /** The last rebuild, with the CV it started from. */
  rebuild: { label: string; before: CvDraft; result: RiveRebuild; used: boolean } | null;
  interview: RiveInterview | null;
};

export const NOTHING_YET: RiveMemory = { profile: null, matches: null, matchedAt: null, rebuild: null, interview: null };

const loaded = new Map<string, RiveMemory>();
const watchers = new Set<() => void>();
const keyOf = (ownerId: string) => `${RIVE_KEY}:${ownerId}`;

function load(ownerId: string): RiveMemory {
  try {
    const found = JSON.parse(window.localStorage.getItem(keyOf(ownerId)) ?? 'null') as Partial<RiveMemory> | null;
    if (!found || typeof found !== 'object') return NOTHING_YET;
    return {
      profile: Array.isArray(found.profile?.experience) && Array.isArray(found.profile?.skills) ? found.profile! : null,
      matches: Array.isArray(found.matches) ? found.matches : null,
      matchedAt: found.matchedAt ?? null,
      rebuild: found.rebuild?.result ? found.rebuild : null,
      interview: Array.isArray(found.interview?.turns) ? found.interview! : null,
    };
  } catch { return NOTHING_YET; }
}

export function readRive(ownerId: string): RiveMemory {
  if (!loaded.has(ownerId)) loaded.set(ownerId, load(ownerId));
  return loaded.get(ownerId)!;
}

export function rememberRive(ownerId: string, news: Partial<RiveMemory>): void {
  const now = { ...readRive(ownerId), ...news };
  loaded.set(ownerId, now);
  try { window.localStorage.setItem(keyOf(ownerId), JSON.stringify(now)); } catch { /* kept until the page closes */ }
  watchers.forEach(tell => tell());
}

export function watchRive(tell: () => void): () => void {
  watchers.add(tell);
  return () => { watchers.delete(tell); };
}

export function useRive(ownerId: string): [RiveMemory, (news: Partial<RiveMemory>) => void] {
  const memory = useSyncExternalStore(watchRive, () => readRive(ownerId), () => NOTHING_YET);
  return [memory, useCallback(news => rememberRive(ownerId, news), [ownerId])];
}
