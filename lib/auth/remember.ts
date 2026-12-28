// lib/auth/remember.ts — makes the /login "Remember me" checkbox real.
//
// Supabase keeps its session in long-lived cookies, and how it stores them is
// fixed when the client is created, long before anyone has ticked or unticked
// the box. So an unticked box is honoured afterwards: we notice that the
// browser was closed since the sign-in, and end the session then.
//
//   sign in, unticked  →  localStorage 'rj44-session-only' = '1'
//                         cookie 'rj44-browser-open' = '1' (no expiry, so the
//                         browser drops it when it closes)
//   reload, or new tab →  both present            → keep the session
//   browser reopened   →  localStorage only       → sign out
//
// The marker is a cookie because every tab shares it. It used to live in
// sessionStorage, which each tab has its own copy of, so opening a second tab
// looked like a restart and signed the person out everywhere.

const SESSION_ONLY_KEY    = 'rj44-session-only';
const BROWSER_OPEN_COOKIE = 'rj44-browser-open';

/**
 * The decision itself, extracted so it can be unit-tested without a DOM.
 *
 * @param sessionOnly the user signed in with "Remember me" unticked
 * @param browserOpen this browser has stayed open since then
 */
export function shouldEndSessionOnRestart(sessionOnly: boolean, browserOpen: boolean): boolean {
  return sessionOnly && !browserOpen;
}

function markBrowserOpen(open: boolean): void {
  document.cookie = open
    ? `${BROWSER_OPEN_COOKIE}=1; path=/; samesite=lax`
    : `${BROWSER_OPEN_COOKIE}=; path=/; samesite=lax; max-age=0`;
}

function isBrowserOpenMarked(): boolean {
  return document.cookie.split('; ').includes(`${BROWSER_OPEN_COOKIE}=1`);
}

/** True when the person signed in with "Remember me" unticked. */
export function isSessionOnly(): boolean {
  if (typeof window === 'undefined') return false;
  try { return window.localStorage.getItem(SESSION_ONLY_KEY) === '1'; } catch { return false; }
}

/** Records the user's choice at sign-in time. Call after a successful auth. */
export function setRememberChoice(remember: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (remember) window.localStorage.removeItem(SESSION_ONLY_KEY);
    else window.localStorage.setItem(SESSION_ONLY_KEY, '1');
    markBrowserOpen(!remember);
  } catch {
    // Private mode / storage disabled. Falling back to "remember" matches the
    // pre-existing behaviour and never locks anyone out.
  }
}

/** Forgets the choice — call on sign-out so the next user starts clean. */
export function clearRememberChoice(): void {
  setRememberChoice(true);
}

/**
 * True when a session-only sign-in has survived a browser restart and should
 * now be ended. Call once, early, on client boot.
 */
export function consumeRestartCheck(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (!shouldEndSessionOnRestart(isSessionOnly(), isBrowserOpenMarked())) return false;
    window.localStorage.removeItem(SESSION_ONLY_KEY);
    return true;
  } catch {
    return false;
  }
}
