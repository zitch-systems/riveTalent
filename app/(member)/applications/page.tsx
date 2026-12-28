'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, ArrowUpRight, Briefcase } from 'lucide-react';
import { useAuthStore, useJobsStore } from '@/lib/store';
import { cn, formatRelativeDate } from '@/lib/utils';
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailBanner';
import { Badge, Card, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { ApplicationsArt } from '@/components/brand/Illustrations';
import { CompanyAvatar, MemberPage, StatusBadge } from '@/components/member/ui';
import type { Application, ApplicationStep } from '@/lib/types';

function ApplicationsContent() {
  const router = useRouter();
  const { applications: localApps } = useJobsStore();
  const user = useAuthStore(s => s.user);
  // Render the page immediately if we already have data in Zustand (from
  // previous sessions / dashboard prefetch). Background fetch refreshes.
  // Cold first visit shows skeleton until server responds (capped at 10s
  // by the failsafe below).
  const [checked, setChecked] = useState(() => localApps.length > 0);
  // Server applications fetched from /api/applications. Source of truth — local
  // zustand applications are kept only as a fallback for the first paint
  // while the network call is in flight.
  const [serverApps, setServerApps] = useState<typeof localApps | null>(null);

  // Deduped by id: a store persisted before addApplication became
  // idempotent can still hold repeats until the server list replaces it.
  const applications = useMemo(() => {
    const seen = new Set<string>();
    return (serverApps ?? localApps).filter(a => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  }, [serverApps, localApps]);

  useEffect(() => {
    let cancelled = false;
    // setChecked AFTER 10s no matter what so the loading skeleton can't
    // hang forever if the fetch stalls. The page then renders with
    // whatever zustand cache exists.
    const failsafe = setTimeout(() => { if (!cancelled) setChecked(true); }, 10000);
    (async () => {
      // /api/applications is both the auth gate and the data source.
      // 8s timeout so we don't stall the page when functions are throttled.
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch('/api/applications', { signal: ctrl.signal });
        clearTimeout(t);
        if (cancelled) return;
        if (res.status === 401) {
          router.replace('/login?next=/applications');
          return;
        }
        if (res.ok) {
          const json = await res.json();
          const list = Array.isArray(json.applications) ? json.applications : [];
          setServerApps(list);
          // Read the live store: it is rehydrated after mount, so the
          // first-render `localApps` would be stale (and empty).
          const current = useJobsStore.getState();
          const knownIds = new Set(current.applications.map(a => a.id));
          // The server sends newest first; prepend oldest first so the
          // store keeps that order.
          for (const a of [...list].reverse()) {
            if (!knownIds.has(a.id)) current.addApplication(a);
          }
        }
      } catch {}
      if (!cancelled) setChecked(true);
    })();
    return () => { cancelled = true; clearTimeout(failsafe); };
  }, []);

  if (!checked) return <ApplicationsSkeleton />;

  const byStatus = {
    active:   applications.filter(a => ['applied','screening','interview'].includes(a.status)),
    offers:   applications.filter(a => a.status === 'offer'),
    closed:   applications.filter(a => ['rejected','withdrawn'].includes(a.status)),
  };

  return (
    <MemberPage>
      <VerifyEmailBanner />
      <PageHeader
        title="My applications"
        description={`${applications.length} total ${applications.length === 1 ? 'application' : 'applications'}`}
        actions={
          <Link
            href="/jobs"
            className={buttonVariants({ variant: applications.length === 0 ? 'secondary' : 'primary' })}
          >
            <Briefcase className="h-4 w-4" aria-hidden="true" /> Browse jobs
          </Link>
        }
      />

      {applications.length === 0 ? (
        <Card padding="none">
          <EmptyState
            headingLevel="h2"
            art={<ApplicationsArt />}
            title="No applications yet"
            description={
              user?.plan === 'free'
                ? 'Apply from any job page and the application is tracked here. A Day Pass or Pro unlocks apply links and contact emails.'
                : 'Apply from any job page and the application is tracked here.'
            }
            actions={
              <Link href="/jobs" className={buttonVariants({ variant: 'primary' })}>
                Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-8">
          {byStatus.active.length > 0 && (
            <ApplicationGroup id="apps-active" title="Active" apps={byStatus.active} tone="active" />
          )}
          {byStatus.offers.length > 0 && (
            <ApplicationGroup id="apps-offers" title="Offers" apps={byStatus.offers} tone="offer" />
          )}
          {byStatus.closed.length > 0 && (
            <ApplicationGroup id="apps-closed" title="Closed" apps={byStatus.closed} tone="closed" />
          )}
        </div>
      )}
    </MemberPage>
  );
}

type GroupTone = 'active' | 'offer' | 'closed';

// Desktop column template, shared by the header row and each row so they line up.
const COLS = {
  withProgress: 'lg:grid-cols-[40px_minmax(0,1fr)_180px_150px_16px]',
  plain:        'lg:grid-cols-[40px_minmax(0,1fr)_150px_16px]',
};

/**
 * One status group. Phones and tablets get a stack of cards; from `lg` the
 * stack becomes a single table-like card with a column header.
 */
function ApplicationGroup({ id, title, apps, tone }: { id: string; title: string; apps: Application[]; tone: GroupTone }) {
  // Only in-progress applications show the step tracker (as before), and the
  // Progress column only appears when there are steps to show.
  const showProgress = tone === 'active' && apps.some(a => (a.steps?.length ?? 0) > 0);
  const cols = showProgress ? COLS.withProgress : COLS.plain;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 flex items-center gap-2 text-[15px] font-bold tracking-[-0.01em] text-ink">
        {title}
        <Badge tone={tone === 'offer' ? 'success' : 'neutral'} size="sm" className="tabular">{apps.length}</Badge>
      </h2>
      <div className="lg:overflow-hidden lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:shadow-card">
        <div
          aria-hidden="true"
          className={cn('hidden gap-4 border-b border-line bg-surface-2 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.1em] text-ink-4 lg:grid', cols)}
        >
          <span className="col-span-2">Role</span>
          {showProgress && <span>Progress</span>}
          <span>Status</span>
          <span />
        </div>
        <ul className="space-y-2.5 lg:space-y-0 lg:divide-y lg:divide-line">
          {apps.map(app => (
            <li
              key={app.id}
              className="overflow-hidden rounded-lg border border-line bg-surface shadow-card lg:rounded-none lg:border-0 lg:shadow-none"
            >
              <Link
                href={`/jobs/${app.jobId}`}
                title="Open job — re-open the application link"
                className={cn(
                  'group flex items-center gap-3.5 px-4 py-4 outline-offset-[-2px] transition-colors sm:px-5 lg:grid lg:gap-4',
                  cols,
                  tone === 'offer' ? 'bg-success-soft/50 hover:bg-success-soft' : 'hover:bg-surface-2',
                )}
              >
                <CompanyAvatar logo={app.companyLogo} company={app.company} muted={tone === 'closed'} />
                <div className="min-w-0 flex-1">
                  {/* Phones: the title wraps to two lines, the meta wraps and
                      the status sits under it, so nothing is cut off. */}
                  <p className={cn(
                    'line-clamp-2 text-sm font-semibold transition-colors group-hover:text-primary-ink sm:truncate',
                    tone === 'closed' ? 'text-ink-2' : 'text-ink',
                  )}>
                    {app.jobTitle}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-3 sm:truncate">{app.company} · Applied {formatRelativeDate(app.appliedAt)}</p>
                  <StatusBadge status={app.status} label={tone === 'offer' ? 'Offer received' : undefined} className="mt-2 sm:hidden" />
                  {showProgress && <StepTrack steps={app.steps} className="mt-2.5 max-w-[260px] lg:hidden" />}
                </div>
                {showProgress && <StepTrack steps={app.steps} className="hidden lg:block" />}
                <StatusBadge status={app.status} label={tone === 'offer' ? 'Offer received' : undefined} className="hidden shrink-0 sm:inline-flex lg:justify-self-start" />
                <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-5 transition-colors group-hover:text-primary-ink" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Segmented progress bar for the application steps (Applied → Decision). */
function StepTrack({ steps, className }: { steps?: ApplicationStep[]; className?: string }) {
  const list = steps ?? [];
  if (list.length === 0) return <span className={className} />;
  const done = list.filter(s => s.done).length;
  const current = [...list].reverse().find(s => s.done)?.label;
  return (
    <div className={cn('min-w-0', className)}>
      <div className="flex items-center gap-1" aria-hidden="true">
        {list.map((step, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', step.done ? 'bg-primary' : 'bg-surface-3')} />
        ))}
      </div>
      <p className="mt-1.5 truncate text-xs text-ink-3">
        Step {done} of {list.length}{current ? ` · ${current}` : ''}
      </p>
    </div>
  );
}

function ApplicationsSkeleton() {
  return (
    <MemberPage>
      <div role="status" aria-label="Loading your applications">
        <div className="flex items-end justify-between gap-4 pb-6">
          <div>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="mt-3 h-4 w-40" />
          </div>
          <Skeleton className="h-11 w-36 rounded-md" />
        </div>
        <Skeleton className="mb-3 h-5 w-24" />
        <div className="space-y-2.5">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-[76px] rounded-lg" />)}
        </div>
      </div>
    </MemberPage>
  );
}

export default function ApplicationsPage() {
  return <ApplicationsContent />;
}
