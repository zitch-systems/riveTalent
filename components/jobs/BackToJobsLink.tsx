'use client';
// components/jobs/BackToJobsLink.tsx
//
// "Back to Jobs" on the job detail page. When the visitor reached this job
// from a /jobs listing card in this tab, going back in history returns them
// to the same search, filters, page and scroll position. Otherwise (a direct
// visit, a shared link, a new tab) it is a plain link to /jobs.
//
// JobCard records the hop (listing URL + job path) in sessionStorage when a
// card is opened; job links themselves stay canonical, with no extra params.
// On mount the hop is moved onto this history entry, so it applies only to
// the visit the card started: reaching the same job later by another link
// (dashboard, a typed URL) creates a new entry without it, and the control
// stays a plain link to /jobs.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type MouseEvent, type ReactNode } from 'react';

const KEY = 'rt:jobs-back';
const STATE_KEY = 'rtJobsBack';

/** Called by JobCard when a card is opened. */
export function rememberListingVisit(toPath: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ from: window.location.pathname + window.location.search, to: toPath }));
  } catch {
    // Storage can be unavailable (private mode, quota): the link falls back to /jobs.
  }
}

/** Moves a pending card hop for this page onto the current history entry. */
function claimListingVisit() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return;
    const { from, to } = JSON.parse(raw) as { from?: string; to?: string };
    if (!from || to !== window.location.pathname) return;
    sessionStorage.removeItem(KEY);
    if (new URL(from, window.location.origin).pathname !== '/jobs') return;
    window.history.replaceState({ ...(window.history.state ?? {}), [STATE_KEY]: from }, '');
  } catch {
    // Storage or history unavailable: the link stays a plain link to /jobs.
  }
}

function cameFromListing(): boolean {
  try {
    return typeof window.history.state?.[STATE_KEY] === 'string' && window.history.length > 1;
  } catch {
    return false;
  }
}

export function BackToJobsLink({ className, children }: { className?: string; children: ReactNode }) {
  const router = useRouter();
  useEffect(() => { claimListingVisit(); }, []);
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    // Let modified clicks (new tab / window) behave as a normal link.
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (cameFromListing()) {
      e.preventDefault();
      router.back();
    }
  }
  return (
    <Link href="/jobs" onClick={onClick} className={className}>
      {children}
    </Link>
  );
}
