// lib/auth/sign-out.ts — logging out, in one place.
//
// supabase.auth.signOut() keeps the browser's session when its request fails
// (no connection, or the auth server answers 5xx). Relied on alone, "Log out"
// could reload the page with the person still signed in and say nothing. Here
// the session always ends in this browser, whatever the server answered.
import { createClient } from '@/lib/supabase/client';
import { clearSupabaseAuthCookies } from '@/lib/supabase/cookies';
import { clearRememberChoice, isSessionOnly } from '@/lib/auth/remember';
import { claimOldDrafts, isMemberDraft } from '@/lib/member/drafts';
import { useAuthStore } from '@/lib/store';

const SIGN_OUT_TIMEOUT_MS = 4000;

/**
 * Ends the session in this browser. `global` also ends the person's sessions
 * on their other devices, which is what "Log out" has always done; `local`
 * leaves those alone.
 */
export async function endSession(scope: 'global' | 'local'): Promise<void> {
  try {
    await Promise.race([
      createClient().auth.signOut({ scope }),
      new Promise(resolve => setTimeout(resolve, SIGN_OUT_TIMEOUT_MS)),
    ]);
  } catch { /* offline, or the auth lock was busy */ }
  clearSupabaseAuthCookies();
}

/** Removes what the site stored in this browser. A member's own drafts stay unless `drafts`. */
export function clearBrowserData({ drafts }: { drafts: boolean }): void {
  clearRememberChoice();
  try {
    for (const key of Object.keys(localStorage)) {
      const ours = key.startsWith('rj44') || key.startsWith('sb-') || key.startsWith('supabase');
      if (ours && (drafts || !isMemberDraft(key))) localStorage.removeItem(key);
    }
  } catch { /* storage blocked: nothing was stored */ }
}

/**
 * Logs out and goes to `to`. Drafts are kept for the member's return, except
 * on a browser they asked us not to remember them on, or with `forgetDrafts`
 * (the account was deleted).
 */
export async function signOutAndLeave(to: string, opts: { forgetDrafts?: boolean } = {}): Promise<void> {
  const drafts = opts.forgetDrafts || isSessionOnly();
  const { user, logout } = useAuthStore.getState();
  if (user) claimOldDrafts(user);
  logout();
  await endSession('global');
  // Last, so an open page has already written anything still unsaved.
  clearBrowserData({ drafts });
  window.location.replace(to);
}
