// lib/admin/next.ts — paths of the private admin entrance.
//
// The admin area is reached only through the ADMIN_PORTAL_SLUG link (see
// lib/admin/portal.ts). Its sign-in and two-factor screens live INSIDE /admin,
// so middleware answers 404 for them too unless the visitor opened that link:
// the public site never shows, links to or redirects into any of this.

/** The operators' sign-in: email and password only. */
export const ADMIN_LOGIN_PATH = '/admin/login';

/** The admin email one-time-code screen (when admin 2FA is switched on). */
export const ADMIN_VERIFY_PATH = '/admin/verify';

/** Admin pages that render without the admin sidebar and access check. */
export const ADMIN_BARE_PATHS: readonly string[] = [ADMIN_LOGIN_PATH, ADMIN_VERIFY_PATH];

const ADMIN_HOME = '/admin';

/**
 * Where the admin sign-in continues to: the requested page when it is inside
 * the admin area, the admin overview otherwise. `next` comes from the address
 * bar, so anything that could leave /admin (another site, a backslash or `..`
 * trick, another section of the site) or loop back to the sign-in falls back.
 */
export function adminNext(raw: string | null | undefined): string {
  if (!raw) return ADMIN_HOME;
  const value = raw.replace(/[\t\r\n]/g, '');
  if (!/^\/admin(?:[/?#]|$)/.test(value)) return ADMIN_HOME;
  if (value.includes('\\') || value.includes('//') || value.includes('..')) return ADMIN_HOME;
  if (value === ADMIN_LOGIN_PATH || /^\/admin\/login(?:[/?#]|$)/.test(value)) return ADMIN_HOME;
  return value;
}
