// lib/member/sync.ts — loads a member's saved jobs and applications.
//
// The server's list replaces what this browser remembered, so a job saved or
// applied for on another device appears and one removed there goes. A failed
// request changes nothing and returns 'failed', so a page can offer to try
// again instead of telling someone they have nothing.
import { useJobsStore } from '@/lib/store';
import type { Application } from '@/lib/types';

export type SyncResult = 'ok' | 'signed-out' | 'failed';

const TIMEOUT_MS = 10_000;

// The page, the dashboard and AuthSyncProvider can all ask on the same load;
// they share one request.
const running = new Map<string, Promise<SyncResult>>();

function sync(path: string, apply: (data: any, before: ReturnType<typeof snapshot>) => void): Promise<SyncResult> {
  const inFlight = running.get(path);
  if (inFlight) return inFlight;
  const run = (async (): Promise<SyncResult> => {
    try {
      const request = fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
      // On a page load AuthSyncProvider restores the stored lists in this same
      // turn. Look at them after that, not before.
      await Promise.resolve();
      const before = snapshot();
      const res = await request;
      if (res.status === 401) return 'signed-out';
      if (!res.ok) return 'failed';
      const data = await res.json();
      // The answer names its owner, so two people's lists never mix, however
      // the account changed while it was on its way. What this browser did
      // meanwhile counts only if the lists were this member's throughout.
      const store = useJobsStore.getState();
      const sameOwner = before.owner === data.userId && store.ownerId === data.userId;
      store.claim(data.userId);
      apply(data, sameOwner ? before : snapshot());
      return 'ok';
    } catch {
      return 'failed';
    } finally {
      running.delete(path);
    }
  })();
  running.set(path, run);
  return run;
}

function snapshot() {
  const { ownerId, savedJobIds, applications } = useJobsStore.getState();
  return { owner: ownerId, saved: new Set(savedJobIds), applied: new Map(applications.map(a => [a.id, a])) };
}

/** Saved jobs. A job saved or removed while the request ran keeps that change. */
export function syncSavedJobs(): Promise<SyncResult> {
  return sync('/api/saved-jobs', (data, before) => {
    const server: string[] = Array.isArray(data.savedJobIds) ? data.savedJobIds : [];
    const store = useJobsStore.getState();
    const now = new Set(store.savedJobIds);
    const added = store.savedJobIds.filter(id => !before.saved.has(id));
    const removed = new Set([...before.saved].filter(id => !now.has(id)));
    store.setSavedJobIds([...added, ...server].filter(id => !removed.has(id)), data.closed ?? []);
  });
}

/** Applications, newest first. One sent or edited while the request ran is kept. */
export function syncApplications(): Promise<SyncResult> {
  return sync('/api/applications', (data, before) => {
    const server: Application[] = Array.isArray(data.applications) ? data.applications : [];
    const known = new Set(server.map(a => a.id));
    const store = useJobsStore.getState();
    const sent = store.applications.filter(a => !before.applied.has(a.id) && !known.has(a.id));
    const edited = new Map(store.applications
      .filter(a => before.applied.has(a.id) && before.applied.get(a.id) !== a)
      .map(a => [a.id, a]));
    store.setApplications([...sent, ...server.map(a => {
      const mine = edited.get(a.id);
      return mine
        ? { ...a, status: mine.status, notes: mine.notes, steps: mine.steps, updatedAt: mine.updatedAt }
        : a;
    })]);
  });
}
