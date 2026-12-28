// lib/jobs-visibility.ts
// PostgREST .or() filter strings for the two "is this job safe to show
// the public" gates. Duplicated as string constants across 8+ landing
// pages and /api/jobs before — collapsing to one place so they don't
// drift.
//
// Usage:
//   query
//     .eq('is_active', true)
//     .or(notExpired())
//     .or(NOT_FLAGGED)
//
// Both filters are written so jobs whose column is NULL (legacy rows
// inserted before migrations v11/v12) still pass — column defaults are
// safe (flagged=false, expires_at=null).

export function notExpired(): string {
  return `expires_at.is.null,expires_at.gt.${new Date().toISOString()}`;
}

export const NOT_FLAGGED = 'flagged.eq.false,flagged.is.null';

/** Listings written by the admin AI Discovery tool. They are saved with
 *  is_active = false and only go public once an admin publishes them. */
export const AI_DISCOVERY_SOURCE = 'ai-discovery';

/** flagged_reason of a job an admin removed. Imports leave flagged rows hidden. */
export const ADMIN_REMOVED = 'admin_removed';

/** The same for a job hidden with its whole company. Refreshing the company
 *  brings these back, never the jobs an admin removed one at a time. */
export const COMPANY_REMOVED = 'admin_removed_company';
