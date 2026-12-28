// src/store/app.ts — client state for saved + applied jobs.
// Demo mode (no backend) is seeded from the handoff; live mode starts empty
// and hydrates from Supabase on sign-in, with optimistic write-through on
// every mutation.
import { create } from 'zustand';
import { type AppStatus, type Job, STATUS_LABEL } from '@/lib/types';
import { SEED_APPLIED, SEED_SAVED } from '@/lib/seed';
import { isSupabaseConfigured } from '@/lib/supabase';
import { applyRemote, setSavedRemote, updateApplicationStatus } from '@/lib/user-state';
import { captureError } from '@/lib/sentry';
import { notifySuccess, tapLight } from '@/lib/haptics';
import { toast } from '@/store/toast';

interface AppState {
  userId: string | null;
  saved: string[];
  applied: Record<string, AppStatus>;
  /** True once the signed-in user's saved/applied rows have loaded from the
   *  server. The free-trial gate waits on this so it can't read `applied` as
   *  empty (and wrongly offer a free apply) during the post-sign-in window. */
  hydrated: boolean;

  isSaved: (id: string) => boolean;
  isApplied: (id: string) => boolean;

  setUserId: (id: string | null) => void;
  hydrate: (data: { saved: string[]; applied: Record<string, AppStatus> }) => void;
  toggleSaved: (id: string) => void;
  /**
   * Track an application (optimistic + write-through). Resolves true once the
   * application is recorded — immediately in demo mode — and false when it was
   * already tracked or the write failed (and was rolled back).
   */
  applyTo: (job: Job) => Promise<boolean>;
  /** Move an existing application to a new status (optimistic + write-through). */
  updateStatus: (jobId: string, status: AppStatus) => void;
  /** Reset to a clean slate (sign-out). */
  reset: () => void;
}

// Saved-job writes, kept outside the reactive state.
//
// * Toggles made before `hydrate()` lands are remembered (id → wanted state) and
//   re-applied on top of the server rows, so a save made while the initial
//   fetch is in flight isn't overwritten by a list read before it.
// * Writes for the same job run one after another, in tap order: two quick
//   toggles can't reach the server out of order, and a failure of an older
//   write can't roll back a newer toggle.
let toggledBeforeHydrate = new Map<string, boolean>();
let savedQueues = new Map<string, Promise<void>>();
let savedLatest = new Map<string, number>();
let savedSeq = 0;

function clearSavedTracking() {
  toggledBeforeHydrate = new Map();
  savedQueues = new Map();
  savedLatest = new Map();
}

/** Server rows plus the toggles the user made before they arrived. */
export function mergeHydratedSaved(serverSaved: string[], localToggles: ReadonlyMap<string, boolean>): string[] {
  const out = serverSaved.filter((id) => localToggles.get(id) !== false);
  for (const [id, wanted] of localToggles) if (wanted && !out.includes(id)) out.push(id);
  return out;
}

export const useAppStore = create<AppState>((set, get) => ({
  userId: null,
  // Seed only in demo mode; a real signed-in user starts from their own rows.
  saved: isSupabaseConfigured ? [] : [...SEED_SAVED],
  applied: isSupabaseConfigured ? {} : { ...SEED_APPLIED },
  // Demo mode has its data up front; a configured build hydrates on sign-in.
  hydrated: !isSupabaseConfigured,

  isSaved: (id) => get().saved.includes(id),
  isApplied: (id) => id in get().applied,

  setUserId: (id) => set((state) => {
    // Auth events can sign a user out remotely or replace the current account
    // without going through signOut(). Clear account-owned state before the new
    // user's rows hydrate so it can never bleed across that transition. Demo
    // mode keeps its seeded state because it has no real account boundary.
    if (state.userId === id) return state;
    if (!isSupabaseConfigured) return { userId: id };
    clearSavedTracking();
    return { userId: id, saved: [], applied: {}, hydrated: false };
  }),
  hydrate: ({ saved, applied }) => {
    const merged = mergeHydratedSaved(saved, toggledBeforeHydrate);
    toggledBeforeHydrate = new Map();
    set({ saved: merged, applied, hydrated: true });
  },

  toggleSaved: (id) => {
    const willSave = !get().saved.includes(id);
    tapLight();
    toast(willSave ? 'Saved' : 'Removed from saved');
    // Optimistic local update.
    set((s) => ({ saved: willSave ? [...s.saved, id] : s.saved.filter((x) => x !== id) }));
    const { userId, hydrated } = get();
    if (!isSupabaseConfigured || !userId) return;
    if (!hydrated) toggledBeforeHydrate.set(id, willSave);

    const key = `${userId}\u0000${id}`;
    const seq = ++savedSeq;
    savedLatest.set(key, seq);
    const queues = savedQueues;
    const previous = queues.get(key) ?? Promise.resolve();
    const run = previous.then(() =>
      setSavedRemote(userId, id, willSave).catch((e) => {
        captureError(e, { scope: 'toggleSaved', id });
        // The request belongs to the account captured above. A late failure
        // after sign-out/account switch must not mutate the next user's state.
        if (get().userId !== userId || queues !== savedQueues) return;
        // A newer toggle for this job is queued behind us: it carries the
        // user's latest intent, so don't roll back over it.
        if (savedLatest.get(key) !== seq) return;
        // Roll back on failure.
        if (toggledBeforeHydrate.has(id)) toggledBeforeHydrate.set(id, !willSave);
        set((s) => ({
          saved: willSave ? s.saved.filter((x) => x !== id) : s.saved.includes(id) ? s.saved : [...s.saved, id],
        }));
        toast(willSave ? "Couldn't save this job. Please try again." : "Couldn't remove this job. Please try again.", 'error');
      }),
    );
    queues.set(key, run);
    void run.then(() => {
      if (queues.get(key) === run) queues.delete(key);
    });
  },

  applyTo: async (job) => {
    if (job.id in get().applied) return false; // already applied — don't double-count
    notifySuccess();
    toast('Application tracked', 'success');
    // The free-trial allowance is measured against the size of `applied`, so
    // optimistically adding the row here both updates the tracker and consumes
    // one trial slot; a rollback below frees it again. No separate counter.
    set((s) => ({ applied: { ...s.applied, [job.id]: 'applied' } }));
    const { userId } = get();
    if (isSupabaseConfigured && userId) {
      try {
        await applyRemote(userId, job);
      } catch (e) {
        captureError(e, { scope: 'applyTo', id: job.id });
        // A write that fails after sign-out/account switch belongs to the old
        // account: leave the new user's state alone.
        if (get().userId !== userId) return false;
        // Roll back the optimistic apply, and tell the user it didn't go
        // through (otherwise "Application sent" shows, then vanishes).
        set((s) => {
          const next = { ...s.applied };
          delete next[job.id];
          return { applied: next };
        });
        toast("Couldn't send your application. Please try again.", 'error');
        return false;
      }
    }
    return true;
  },

  updateStatus: (jobId, status) => {
    const prev = get().applied[jobId];
    if (prev === undefined || prev === status) return;
    tapLight();
    toast(`Marked as ${STATUS_LABEL[status].toLowerCase()}`, 'success');
    set((s) => ({ applied: { ...s.applied, [jobId]: status } }));
    const { userId } = get();
    if (isSupabaseConfigured && userId) {
      updateApplicationStatus(userId, jobId, status).catch((e) => {
        captureError(e, { scope: 'updateStatus', id: jobId });
        if (get().userId !== userId) return;
        // Roll back on failure.
        set((s) => ({ applied: { ...s.applied, [jobId]: prev } }));
        toast("Couldn't save the status. Please try again.", 'error');
      });
    }
  },

  reset: () => {
    clearSavedTracking();
    set({ saved: [], applied: {}, userId: null, hydrated: !isSupabaseConfigured });
  },
}));
