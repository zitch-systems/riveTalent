// lib/auth/redirect.ts
// Single source of truth for "where should this user land after auth?"
// Used by both the password-login flow and the OAuth callback so both honor
// the same role-based routing rules. Also enforces that a `next` URL is
// compatible with the user's role — admins are never sent to /dashboard,
// members are never sent to /admin (those would just bounce).
import { isHardcodedAdmin } from '@/lib/admin-emails';

export type Role = 'admin' | 'user' | 'agent';

export function resolveRole(opts: { profileRole?: string | null; email?: string | null }): Role {
  if (opts.profileRole === 'admin') return 'admin';
  if (isHardcodedAdmin(opts.email)) return 'admin';
  // Agents register + sign in exactly like a member; an admin flips their
  // role to 'agent' in the backend. The hardcoded-admin check above wins, so
  // an admin who is also tagged 'agent' still lands in /admin.
  if (opts.profileRole === 'agent') return 'agent';
  return 'user';
}

const ADMIN_HOME  = '/admin';
const MEMBER_HOME = '/dashboard';
const AGENT_HOME  = '/agent';

// Returns the post-login destination for a given role + requested next URL.
// - If `next` is null/empty/'/login' it falls back to the role's home.
// - If `next` is incompatible with the role (e.g. member asking for /admin),
//   we ignore it and send to the role's home.
// - Only allows same-origin relative paths to prevent open-redirect attacks.
export function destinationForRole(role: Role, next?: string | null): string {
  const home = role === 'admin' ? ADMIN_HOME : role === 'agent' ? AGENT_HOME : MEMBER_HOME;

  if (!next || typeof next !== 'string') return home;

  // Strip tab/newline characters per WHATWG URL parsing — browsers
  // ignore them when resolving Location headers, so a value like
  // `/\tevil.com` would otherwise sail past the slash/backslash check.
  const cleaned = next.replace(/[\t\r\n]/g, '');

  // Reject anything that isn't a same-origin relative path. Backslash
  // check closes the `/\evil.com` bypass: the WHATWG URL spec normalises
  // `\` to `/` inside special schemes (http/https/ws/wss/ftp/file), so
  // `Location: /\evil.com` resolves to `http://evil.com/` in every
  // mainstream browser. Reject any next that contains a backslash.
  if (!cleaned.startsWith('/'))    return home;
  if (cleaned.startsWith('//'))    return home;
  if (cleaned.includes('://'))     return home;
  if (cleaned.includes('\\'))      return home;

  // Resolve it the way the browser will (dot-segments, `%2e%2e`) and check
  // the result, decoded, so `/jobs/%2e%2e/admin` or `/%61dmin` can't slip
  // past the checks below.
  let resolved: URL;
  try { resolved = new URL(cleaned, SAME_ORIGIN); } catch { return home; }
  if (resolved.origin !== SAME_ORIGIN) return home;
  let path: string;
  try { path = decodeURIComponent(resolved.pathname).toLowerCase(); } catch { return home; }
  if (path.includes('/..') || path.includes('//') || path.includes('\\')) return home;
  const target = resolved.pathname + resolved.search + resolved.hash;

  // Don't loop back to auth pages
  if (path === '/login' || path === '/register' || path.startsWith('/auth/')) return home;

  // Keep each role inside the surfaces it can actually use, so a stale or
  // cross-role `next` doesn't send them somewhere that just bounces. Agents
  // are members too, so /dashboard is intentionally left reachable for them.
  if (role === 'admin' && path.startsWith('/dashboard')) return ADMIN_HOME;
  if (role === 'admin' && path.startsWith('/agent'))     return ADMIN_HOME;
  if (role === 'user'  && path.startsWith('/admin'))     return MEMBER_HOME;
  if (role === 'user'  && path.startsWith('/agent'))     return MEMBER_HOME;
  if (role === 'agent' && path.startsWith('/admin'))     return AGENT_HOME;

  return target;
}

const SAME_ORIGIN = 'https://same-origin.invalid';

/**
 * Where the PUBLIC sign-in screens (/login, /register, /auth/callback) send
 * someone. The admin area is private: it is reached only through the
 * ADMIN_PORTAL_SLUG link and its own sign-in at /admin/login, so the public
 * flows treat an admin exactly like a member and never route to /admin.
 */
export function publicDestinationForRole(role: Role, next?: string | null): string {
  return destinationForRole(role === 'admin' ? 'user' : role, next);
}
