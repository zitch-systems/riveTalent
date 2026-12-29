// Who the signed-in user is, as the SERVER sees it. Admin screens must use
// this, not a direct `profiles` read in the browser: the private admin email
// list (HARDCODED_ADMIN_EMAILS) is server-only, so the browser cannot tell an
// email-listed admin from a member. /api/profile applies that list.
import { ADMIN_LOGIN_PATH, adminNext } from './next';

export type AdminProfile = {
  role?: string | null;
  plan?: string | null;
  plan_expires_at?: string | null;
  name?: string | null;
  created_at?: string | null;
  profile_completion?: number | null;
};

/** Best effort: the signed-in user's profile, or null when the server can't say. */
export async function loadProfile(timeoutMs = 5000): Promise<AdminProfile | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('/api/profile', { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.profile ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Where a signed-in account that is not an admin goes: the admin sign-in,
 * which says why and lets the operator sign in with the admin account. Never
 * the member dashboard, which leaves no way back to the admin area.
 */
export function adminDeniedHref(
  path: string | null | undefined,
  reason: 'no-access' | 'unchecked' = 'no-access',
): string {
  const params = new URLSearchParams({ denied: reason, next: adminNext(path) });
  return `${ADMIN_LOGIN_PATH}?${params.toString()}`;
}
