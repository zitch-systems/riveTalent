// lib/store.ts
// zustand v5: this store only uses `create` + `persist`/`createJSONStorage`
// (no createWithEqualityFn / default import), so the v4→v5 upgrade is a no-op
// here. Matches the mobile app, which already runs zustand 5.
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User, Toast, Application, SearchFilters } from './types';

// Safe localStorage wrapper — works in SSR (no window) and client
const storage = () =>
  typeof window !== 'undefined'
    ? localStorage
    : { getItem: () => null, setItem: () => {}, removeItem: () => {} };

// ── Auth Store ──────────────────────────────────────────────────────────────
interface AuthState {
  user: User | null;
  token: string | null;
  // True after Header's syncAuth has confirmed the persisted user matches a
  // real Supabase session (or cleared it). Until then, persisted role/plan
  // might be from a *previous* account on this browser, so role-dependent UI
  // (Admin link, plan badge) must not render.
  hydrated: boolean;
  // Actions
  login:      (user: User, token: string) => void;
  logout:     () => void;
  setUser:    (user: User | null) => void;
  setHydrated:(v: boolean) => void;
  updateUser: (patch: Partial<User>) => void;
  // Selectors (functions so they always read latest state)
  isLoggedIn: () => boolean;
  isPro:      () => boolean;
  isAdmin:    () => boolean;
  isAgent:    () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user:  null,
      token: null,
      hydrated: false,

      login:      (user, token) => set({ user, token, hydrated: true }),
      logout:     () => {
        // Wipe in-memory + persisted state from BOTH stores, so nothing is
        // left for the next person on this device.
        useJobsStore.getState().reset();
        set({ user: null, token: null, hydrated: true });
        try { localStorage.removeItem('rj44-auth'); } catch {}
      },
      setHydrated:(v) => set({ hydrated: v }),
      setUser:    (user) => {
        // Saved jobs and applications belong to one account. Clear them when
        // someone else signs in, however the last person left: their session
        // may have ended on another device, or Google may have brought the new
        // person straight back without passing through /login.
        //
        // setUser(null) clears nothing. A slow or failed session check calls
        // it too, and wiping there made people's applied jobs read 0.
        if (user) useJobsStore.getState().claim(user.id, get().user?.id ?? null);
        set({ user, hydrated: true }); // any explicit setUser counts as a confirmed sync
      },
      updateUser: (patch) =>
        set((s) => ({ user: s.user ? { ...s.user, ...patch } : null })),

      isLoggedIn: () => !!get().user,
      isPro:      () => ['daily', 'pro', 'admin'].includes(get().user?.plan ?? ''),
      isAdmin:    () => get().user?.role === 'admin',
      isAgent:    () => get().user?.role === 'agent',
    }),
    {
      name:    'rj44-auth',
      storage: createJSONStorage(storage),
      // skipHydration: true means Zustand will NOT auto-read localStorage
      // at module-load time on the client. Both SSR and the first client
      // render see the empty default state (user: null) — preventing the
      // hydration mismatch where logged-in JobCard headers, BottomNav badges
      // and JobActionsCard "Apply" buttons diverged between the server HTML
      // (logged-out look) and the first client render (logged-in look from
      // localStorage). AuthSyncProvider explicitly calls
      // useAuthStore.persist.rehydrate() after mount.
      skipHydration: true,
      partialize: (state) => ({
        user: state.user,
        token: state.token,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.hydrated = false;
      },
    }
  )
);

// ── UI / Toast Store ─────────────────────────────────────────────────────────
interface UIState {
  toasts:         Toast[];
  mobileMenuOpen: boolean;
  addToast:       (toast: Omit<Toast, 'id'>) => void;
  removeToast:    (id: string) => void;
  setMobileMenuOpen: (open: boolean) => void;
  toast: (message: string, type?: Toast['type'], duration?: number) => void;
}

export const useUIStore = create<UIState>((set) => ({
  toasts:         [],
  mobileMenuOpen: false,

  addToast: (t) => {
    const id = Math.random().toString(36).slice(2, 8);
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    const dur = t.duration ?? 4000;
    if (dur > 0)
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), dur);
  },

  removeToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),

  toast: (message, type = 'info', duration = 4000) => {
    const id = Math.random().toString(36).slice(2, 8);
    set((s) => ({ toasts: [...s.toasts, { id, message, type, duration }] }));
    if (duration > 0)
      setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), duration);
  },
}));

// ── Jobs / Saved Store ────────────────────────────────────────────────────────
interface JobsState {
  /** The account this data belongs to; null until someone signs in. */
  ownerId:       string | null;
  savedJobIds:   string[];
  /** The saved jobs that can no longer be opened, with their titles. */
  closedSaves:   { id: string; title: string }[];
  applications:  Application[];
  savedFilters:  SearchFilters;
  toggleSave:    (id: string) => boolean;
  isSaved:       (id: string) => boolean;
  addApplication:(app: Application) => void;
  updateApplication:(id: string, changes: Partial<Application>) => void;
  hasApplied:    (jobId: string) => boolean;
  setSavedFilters:(f: SearchFilters) => void;
  /** Replace the saved set wholesale — used by the AuthSync hydrate
   *  call to merge the server-side `saved_jobs` table into Zustand. */
  setSavedJobIds:(ids: string[], closed?: { id: string; title: string }[]) => void;
  /** Replace the applications wholesale (see lib/member/sync.ts). */
  setApplications:(apps: Application[]) => void;
  /** Mark the data as `userId`'s, dropping it first if it is someone else's.
   *  `previousUserId` is who was signed in when unowned data was stored. */
  claim:         (userId: string, previousUserId?: string | null) => void;
  reset:         () => void;
}

export const useJobsStore = create<JobsState>()(
  persist(
    (set, get) => ({
      ownerId:      null,
      savedJobIds:  [],
      closedSaves:  [],
      applications: [],
      savedFilters: {},

      toggleSave: (id) => {
        const saved = get().savedJobIds.includes(id);
        set((s) => ({
          savedJobIds: saved
            ? s.savedJobIds.filter((x) => x !== id)
            : [...s.savedJobIds, id],
          closedSaves: s.closedSaves.filter((j) => j.id !== id),
        }));
        return !saved;
      },

      isSaved:        (id)    => get().savedJobIds.includes(id),
      // Server-sourced replace. Used by the AuthSync hydrate fetch on
      // mount so the server (source of truth) wins over any stale
      // localStorage from a different device. If a user unsaves a
      // job on device B, device A on next load sees the server set
      // and the locally-cached id disappears — without this it would
      // resurrect on every page load via a merge.
      //
      // The race against an in-flight optimistic toggleSave is real
      // but narrow (the AuthSync useEffect fires before the UI is
      // interactive, ~100ms window). If a user does manage to click
      // Save in that window, the server POST still fires and the
      // next page nav reconciles via this same path.
      setSavedJobIds: (ids, closed = []) => set(() => ({
        savedJobIds: Array.from(new Set(ids)),
        closedSaves: closed.filter((j) => ids.includes(j.id)),
      })),
      setApplications: (apps) => set({ applications: apps }),
      claim: (userId, previousUserId = null) => {
        const { ownerId } = get();
        if (ownerId === userId) return;
        // Browsers that stored this before owners were recorded have none.
        // Trust it only for the person who was signed in at the time.
        if (!ownerId && previousUserId === userId) { set({ ownerId: userId }); return; }
        set({ ownerId: userId, savedJobIds: [], closedSaves: [], applications: [], savedFilters: {} });
      },
      // Idempotent: a retried request may hand back a row the store holds.
      addApplication: (app)   => set((s) => (
        s.applications.some((a) => a.id === app.id) ? s : { applications: [app, ...s.applications] }
      )),
      updateApplication: (id, changes) => set((s) => ({
        applications: s.applications.map((a) => (a.id === id ? { ...a, ...changes } : a)),
      })),
      hasApplied:     (jobId) => get().applications.some((a) => a.jobId === jobId),
      setSavedFilters:(f)     => set({ savedFilters: f }),
      // Wipe in-memory state AND the persisted localStorage entry.
      reset: () => {
        set({ ownerId: null, savedJobIds: [], closedSaves: [], applications: [], savedFilters: {} });
        try { localStorage.removeItem('rj44-jobs'); } catch {}
      },
    }),
    {
      name:    'rj44-jobs',
      storage: createJSONStorage(storage),
      // Same skipHydration treatment as useAuthStore — savedJobIds is read
      // by JobCard's "Saved" badge and the BottomNav saved-count pill,
      // both rendered server-side. AuthSyncProvider triggers rehydration
      // after mount via useJobsStore.persist.rehydrate().
      skipHydration: true,
    }
  )
);

// useLangStore was scaffolded for a multi-locale feature that never
// shipped — no component imported it and the persisted `rj44-lang`
// localStorage entry was dead weight. Removed in this commit. If
// internationalisation comes back, lift from this commit's parent.
