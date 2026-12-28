'use client';
// app/saved/page.tsx — the user's saved jobs.
//
// saved_jobs has had a server data layer since the cross-device-sync
// feature, but the only surface was a 3-item preview on /dashboard — past
// three, saved jobs were un-viewable. This is the full listing.
//
// /api/saved-jobs is both the auth gate and the authoritative id set;
// job details come from /api/jobs?ids= (which the dashboard preview also
// uses). That endpoint caps the IN list at 10, so we chunk + merge.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Briefcase, Info, RotateCw } from 'lucide-react';
import { useJobsStore } from '@/lib/store';
import { JobCard } from '@/components/jobs/JobCard';
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailBanner';
import { Card, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { SavedArt, SearchArt, UnlinkedArt } from '@/components/brand/Illustrations';
import { MemberPage } from '@/components/member/ui';
import type { Job } from '@/lib/types';

// /api/jobs?ids= caps the IN list at 10, so fetch in chunks and merge.
// `ok` is false if ANY chunk failed so the caller can tell a transient
// network error apart from jobs that are genuinely gone — otherwise a
// single blip would wrongly tell the user their saves were removed.
async function fetchJobsByIds(ids: string[]): Promise<{ jobs: Job[]; ok: boolean }> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 10) chunks.push(ids.slice(i, i + 10));
  let ok = true;
  const results = await Promise.all(
    chunks.map(chunk =>
      fetch(`/api/jobs?ids=${chunk.join(',')}`)
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: { jobs?: Job[] }) => d.jobs ?? [])
        .catch(() => { ok = false; return [] as Job[]; }),
    ),
  );
  return { jobs: results.flat(), ok };
}

function SavedContent() {
  const router = useRouter();
  const savedJobIds    = useJobsStore(s => s.savedJobIds);
  const setSavedJobIds = useJobsStore(s => s.setSavedJobIds);
  const [checked, setChecked]     = useState(false);
  const [jobs, setJobs]           = useState<Job[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const failsafe = setTimeout(() => { if (!cancelled) setChecked(true); }, 10000);
    (async () => {
      let ids: string[] = savedJobIds;
      // /api/saved-jobs is the auth gate + authoritative set.
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch('/api/saved-jobs', { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(t);
        if (cancelled) return;
        if (res.status === 401) { router.replace('/login?next=/saved'); return; }
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.savedJobIds)) {
            ids = data.savedJobIds;
            setSavedJobIds(ids); // server is source of truth on load (replace)
          }
        }
      } catch {}
      if (cancelled) return;
      if (ids.length === 0) { setJobs([]); setLoadError(false); setChecked(true); return; }
      const { jobs: fetched, ok } = await fetchJobsByIds(ids);
      if (!cancelled) { setJobs(fetched); setLoadError(!ok); setChecked(true); }
    })();
    return () => { cancelled = true; clearTimeout(failsafe); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Filter the fetched details against the live store so an unsave on this
  // page (JobCard's bookmark) removes the card instantly, and keep the
  // saved order from the store.
  const visible = savedJobIds
    .map(id => jobs.find(j => j.id === id))
    .filter((j): j is Job => !!j);
  // Only count ids as "gone" when the fetch actually succeeded — a failed
  // chunk must not be reported as a permanently-removed job.
  const unavailable = loadError ? 0 : savedJobIds.length - visible.length;

  if (!checked) return (
    <MemberPage>
      <div role="status" aria-label="Loading your saved jobs">
        <div className="flex items-end justify-between gap-4 pb-6">
          <div>
            <Skeleton className="h-8 w-44" />
            <Skeleton className="mt-3 h-4 w-28" />
          </div>
          <Skeleton className="h-11 w-36 rounded-md" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-40 rounded-xl md:h-56" />)}
        </div>
      </div>
    </MemberPage>
  );

  const browseJobs = (
    <Link href="/jobs" className={buttonVariants({ variant: 'primary' })}>
      Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );

  return (
    <MemberPage>
      <VerifyEmailBanner />
      <PageHeader
        title="Saved jobs"
        description={`${savedJobIds.length} ${savedJobIds.length === 1 ? 'job' : 'jobs'} saved`}
        actions={
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary' })}>
            <Briefcase className="h-4 w-4" aria-hidden="true" /> Browse jobs
          </Link>
        }
      />

      {savedJobIds.length === 0 ? (
        // True empty state — nothing saved.
        <Card padding="none">
          <EmptyState
            headingLevel="h2"
            art={<SavedArt />}
            title="No saved jobs yet"
            description="Tap the bookmark on any job to save it here for later."
            actions={browseJobs}
          />
        </Card>
      ) : visible.length === 0 ? (
        loadError ? (
          // Has saved ids, but the detail fetch failed — offer a retry, do
          // NOT claim the jobs were removed.
          <Card padding="none">
            <EmptyState
              headingLevel="h2"
              art={<UnlinkedArt />}
              title="Couldn’t load your saved jobs"
              description="We hit a hiccup talking to the server — your saves are safe. Refresh to try again."
              actions={
                <Button onClick={() => window.location.reload()}>
                  <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
                </Button>
              }
            />
          </Card>
        ) : (
          // Has saved ids, fetch succeeded, but none are still active.
          <Card padding="none">
            <EmptyState
              headingLevel="h2"
              art={<SearchArt />}
              title="Your saved jobs are no longer available"
              description={`The ${savedJobIds.length === 1 ? 'job you saved has' : `${savedJobIds.length} jobs you saved have`} expired or been removed. Browse the latest openings below.`}
              actions={browseJobs}
            />
          </Card>
        )
      ) : (
        <section aria-labelledby="saved-list-title">
          <h2 id="saved-list-title" className="sr-only">Your saved jobs</h2>
          <div className="divide-y divide-line border-y border-line md:grid md:grid-cols-2 md:gap-4 md:divide-y-0 md:border-0 xl:grid-cols-3">
            {visible.map(job => <JobCard key={job.id} job={job} />)}
          </div>
          {unavailable > 0 && (
            <p className="mt-6 flex items-center justify-center gap-2 text-center text-[13px] text-ink-3">
              <Info className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
              {unavailable} saved {unavailable === 1 ? 'job is' : 'jobs are'} no longer available and {unavailable === 1 ? 'was' : 'were'} hidden.
            </p>
          )}
        </section>
      )}
    </MemberPage>
  );
}

export default function SavedJobsPage() {
  return <SavedContent />;
}
