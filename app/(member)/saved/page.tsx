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
import { Briefcase, RotateCw, X } from 'lucide-react';
import { syncSavedJobs } from '@/lib/member/sync';
import { unsaveJobRemote } from '@/lib/saved-jobs-sync';
import { useJobsStore, useUIStore } from '@/lib/store';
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
      fetch(`/api/jobs?ids=${chunk.join(',')}`, { signal: AbortSignal.timeout(15_000) })
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: { jobs?: Job[] }) => d.jobs ?? [])
        .catch(() => { ok = false; return [] as Job[]; }),
    ),
  );
  return { jobs: results.flat(), ok };
}

function SavedContent() {
  const router = useRouter();
  const { toast } = useUIStore();
  const { savedJobIds, closedSaves } = useJobsStore();
  const [checked, setChecked]     = useState(false);
  const [jobs, setJobs]           = useState<Job[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Both the auth gate and the authoritative list. If it fails, fall back
      // to what this browser remembers.
      const listed = await syncSavedJobs();
      if (cancelled) return;
      if (listed === 'signed-out') { router.replace('/login?next=/saved'); return; }
      const { savedJobIds: ids, closedSaves: closed } = useJobsStore.getState();
      const { jobs: fetched, ok } = await fetchJobsByIds(ids.filter(id => !closed.some(j => j.id === id)));
      if (cancelled) return;
      setJobs(fetched);
      setLoadError(!ok || (listed === 'failed' && ids.length === 0));
      setChecked(true);
    })();
    return () => { cancelled = true; };
  }, [router]);

  async function remove(ids: string[]) {
    const before = useJobsStore.getState();
    before.setSavedJobIds(before.savedJobIds.filter(id => !ids.includes(id)), before.closedSaves);
    for (let i = 0; i < ids.length; i += 100) {
      const { ok } = await unsaveJobRemote(ids.slice(i, i + 100));
      if (ok) continue;
      before.setSavedJobIds(before.savedJobIds, before.closedSaves);
      void syncSavedJobs();
      toast('Couldn’t remove that. Check your connection and try again.', 'error');
      return;
    }
  }

  // Filter the fetched details against the live store so an unsave on this
  // page (JobCard's bookmark) removes the card instantly, and keep the
  // saved order from the store.
  const visible = savedJobIds
    .map(id => jobs.find(j => j.id === id))
    .filter((j): j is Job => !!j);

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
      Browse jobs
    </Link>
  );

  return (
    <MemberPage>
      <VerifyEmailBanner />
      <PageHeader
        title="Saved jobs"
        description={loadError
          ? undefined
          : `${visible.length} open ${visible.length === 1 ? 'job' : 'jobs'}${closedSaves.length ? `, ${closedSaves.length} closed` : ''}`}
        actions={
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary' })}>
            <Briefcase className="h-4 w-4" aria-hidden="true" /> Browse jobs
          </Link>
        }
      />

      {savedJobIds.length === 0 && !loadError ? (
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
          // The list or the job details failed to load — offer a retry, do
          // NOT claim there is nothing saved or that the jobs were removed.
          <Card padding="none">
            <EmptyState
              headingLevel="h2"
              art={<UnlinkedArt />}
              title="Couldn’t load your saved jobs"
              description="The server didn’t answer. Your saved jobs are safe."
              actions={
                <Button onClick={() => window.location.reload()}>
                  <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
                </Button>
              }
            />
          </Card>
        ) : (
          // Has saved ids, fetch succeeded, but none are still open.
          <Card padding="none">
            <EmptyState
              headingLevel="h2"
              art={<SearchArt />}
              title={savedJobIds.length === 1 ? 'The job you saved has closed' : 'The jobs you saved have closed'}
              description="Employers take jobs down once they are filled. New ones are added every day."
              actions={browseJobs}
            />
          </Card>
        )
      ) : (
        <section aria-labelledby="saved-list-title">
          <h2 id="saved-list-title" className="sr-only">Your saved jobs</h2>
          <div className="border-y border-line max-md:divide-y max-md:divide-line md:grid md:grid-cols-2 md:gap-4 md:border-0 xl:grid-cols-3">
            {visible.map(job => <JobCard key={job.id} job={job} />)}
          </div>
        </section>
      )}

      {closedSaves.length > 0 && (
        <section aria-labelledby="closed-list-title" className="mt-10">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 id="closed-list-title" className="text-base font-bold text-ink">Closed jobs</h2>
            <Button variant="ghost" size="sm" onClick={() => void remove(closedSaves.map(j => j.id))} className="-mr-3 max-sm:h-11">
              Remove all
            </Button>
          </div>
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {closedSaves.map(job => (
              <li key={job.id} className="flex items-center gap-3 py-1 pl-4 pr-1.5 sm:pl-5">
                <span className="min-w-0 flex-1 truncate text-sm text-ink-3">{job.title}</span>
                <Button variant="ghost" size="icon" onClick={() => void remove([job.id])} aria-label={`Remove ${job.title}`} className="text-ink-3">
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </MemberPage>
  );
}

export default function SavedJobsPage() {
  return <SavedContent />;
}
