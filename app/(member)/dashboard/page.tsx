'use client';
import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bookmark, ChevronRight, ClipboardList, MapPin, UserRound, Zap,
} from 'lucide-react';
import { createClient, getAuthedUserSafe } from '@/lib/supabase/client';
import { useAuthStore, useJobsStore, useUIStore } from '@/lib/store';
import { CLIENT_USER_COLS, toClientUser } from '@/lib/auth/client-user';
import { syncApplications, syncSavedJobs } from '@/lib/member/sync';
import { formatRelativeDate, cn } from '@/lib/utils';
import { statedLocation } from '@/lib/jobs/location-disclosure';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailBanner';
import { RecommendedJobs } from '@/components/dashboard/RecommendedJobs';
import { EmployerName } from '@/components/jobs/EmployerName';
import { CAREER_TOOLS, RIVE_HREF } from '@/components/layout/nav-config';
import {
  Badge, EmptyState, IconBadge, PageHeader, Skeleton, cardVariants,
} from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { ApplicationsArt, SavedArt } from '@/components/brand/Illustrations';
import {
  CompanyAvatar, MemberPage, MemberPanel, MoreLink, SectionHeader, SessionFallback, StatLink, StatusBadge,
} from '@/components/member/ui';
import type { Job } from '@/lib/types';

// Inner component — uses useSearchParams, so must be inside <Suspense>
function DashboardContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const supabase     = createClient();
  const { user, setUser } = useAuthStore();
  const { applications, savedJobIds, closedSaves } = useJobsStore();
  const { toast } = useUIStore();
  // Optimistic render: if persisted Zustand has a user, show the dashboard
  // immediately with that data and run the profile refresh in the
  // background. Skeleton only shows on a genuinely cold first visit.
  // Use `user` from the hook subscription (above) — getState() reads the
  // pre-hydration null and would force the skeleton on every cold load.
  const [loading, setLoading] = useState(!user);
  useEffect(() => { if (user && loading) setLoading(false); }, [user, loading]);
  const [featured, setFeatured] = useState<Job[]>([]);
  // Which of the member's lists could not be loaded. An empty list only means
  // "none yet" when it could.
  const [failed, setFailed] = useState({ applications: false, saved: false });

  // The three newest saves that are still open, with their details.
  const closedIds = new Set(closedSaves.map(j => j.id));
  const openSaves = savedJobIds.filter(id => !closedIds.has(id));
  const previewIds = openSaves.slice(0, 3).join(',');
  const [preview, setPreview] = useState<{ ids: string; jobs: Job[] | null }>({ ids: '', jobs: [] });
  const savedJobs = preview.ids === previewIds ? preview.jobs : undefined; // undefined: loading, null: failed

  useEffect(() => {
    let cancelled = false;
    // HARD failsafe: clear the loading skeleton after 10s no matter what.
    // Without this, any stall in loadSession (e.g., a hanging Supabase
    // call with no timeout) leaves the dashboard spinning forever on
    // throttled Vercel functions.
    const failsafe = setTimeout(() => { if (!cancelled) setLoading(false); }, 10000);
    async function loadSession() {
      try {
        // Fast path: Header.syncAuth already validates the session on every
        // page mount and populates Zustand. If Zustand has a user we trust
        // it for first paint, refresh the profile data in the background,
        // and skip the dashboard's own getAuthedUserSafe round-trip (which
        // was duplicating middleware getUser + Header getUser on every
        // dashboard load and adding ~2s of latency in the cold path).
        const persistedUser = useAuthStore.getState().user;
        let authUser: { id: string; email?: string | null } | null = persistedUser
          ? { id: persistedUser.id, email: persistedUser.email }
          : null;

        if (!authUser) {
          // Cold load with no persisted user — fall back to the validated
          // path with the 2s retry to absorb token-refresh races.
          let attempt = await getAuthedUserSafe(supabase);
          if (attempt.status === 'unauthed' && useAuthStore.getState().user) {
            await new Promise(r => setTimeout(r, 2000));
            attempt = await getAuthedUserSafe(supabase);
          }
          const { user: u, status } = attempt;
          if (status === 'unauthed')  { router.replace('/login?next=/dashboard'); return; }
          // Transient — DON'T redirect. Mobile slow networks legitimately
          // hit this with valid sessions. Render the page; the
          // sign-in fallback at the bottom covers genuine logged-out.
          if (status === 'transient') {
            setLoading(false);
            return;
          }
          if (!u)                     { router.replace('/login?next=/dashboard'); return; }
          authUser = u;
        }

        let profile: any = null;
        try {
          const queryPromise = supabase
            .from('profiles')
            .select(CLIENT_USER_COLS)
            .eq('id', authUser.id)
            .maybeSingle()
            .then(({ data }) => data);
          const timeoutPromise = new Promise<null>(res => setTimeout(() => res(null), 5000));
          profile = await Promise.race([queryPromise, timeoutPromise]);
        } catch {}

        // Profile missing — common right after a fresh Google OAuth signup:
        // the auth/callback profile upsert runs in waitUntil (background)
        // and may not have finished before the browser lands here. Also
        // covers the case where the on_auth_user_created trigger hasn't
        // committed yet. Render a skeleton user from the auth session so
        // the page is never blank, then retry the profile fetch a few
        // times to upgrade the state once the row appears.
        //
        // CRITICAL: write the skeleton whenever the persisted user's id
        // does not match the authed user. Otherwise a previous user's
        // localStorage state on the same device leaks into the new login —
        // they would see the prior user's name / plan / role until the
        // background retry caught up. That was a real security bug.
        if (!profile) {
          const persisted = useAuthStore.getState().user;
          if (!persisted || persisted.id !== authUser.id) {
            // Use the full auth user (not just id+email) so we can pick up
            // user_metadata.name / full_name from Google.
            const { data: { user: fullUser } } = await supabase.auth.getUser();
            const meta = (fullUser?.user_metadata ?? {}) as Record<string, any>;
            const fallbackName = meta.name ?? meta.full_name ?? authUser.email!.split('@')[0];
            setUser({
              id: authUser.id,
              email: authUser.email!,
              name: fallbackName,
              plan: 'free',
              role: 'user',
              joinedAt: new Date().toISOString(),
              profileCompletion: 20,
            });
          }
          setLoading(false);
          // Background retry: poll for the profile row up to 5x at 1s
          // intervals. Once it lands, replace the skeleton user with the
          // real one. This is what catches up to the trigger / waitUntil
          // upsert without blocking the first paint.
          let tries = 0;
          const retry = async () => {
            tries++;
            const { data: row } = await supabase
              .from('profiles')
              .select(CLIENT_USER_COLS)
              .eq('id', authUser.id)
              .maybeSingle();
            if (row) {
              const next = toClientUser(authUser, row, useAuthStore.getState().user?.plan);
              if (next.role === 'admin') { router.replace('/admin'); return; }
              setUser(next);
              return;
            }
            if (tries < 5) setTimeout(retry, 1000);
          };
          setTimeout(retry, 800);
          return;
        }

        const next = toClientUser(authUser, profile, useAuthStore.getState().user?.plan);
        // Admins shouldn't be on /dashboard — send them to /admin
        if (next.role === 'admin') {
          router.replace('/admin');
          return;
        }
        setUser(next);
      } catch {
        // Network exception — don't redirect, keep showing the page
      }
      setLoading(false);
    }

    async function loadJobs() {
      try {
        // The default order puts featured jobs first.
        const res = await fetch('/api/jobs?perPage=3');
        if (res.ok) {
          const data = await res.json();
          const jobs: Job[] = data.jobs ?? [];
          setFeatured(jobs.filter((j: Job) => j.featured));
        }
      } catch {}
    }

    // Wrap loadSession in try/finally so setLoading(false) always fires
    // even if an inner await throws unexpectedly.
    (async () => {
      try { await loadSession(); } finally { if (!cancelled) setLoading(false); }
    })();
    loadJobs();
    void syncApplications().then(r => { if (!cancelled) setFailed(f => ({ ...f, applications: r === 'failed' })); });
    void syncSavedJobs().then(r => { if (!cancelled) setFailed(f => ({ ...f, saved: r === 'failed' })); });
    return () => { cancelled = true; clearTimeout(failsafe); };
  }, []);

  // Load saved job details whenever savedJobIds change.
  // One batched request via /api/jobs?ids=a,b,c instead of N×1 round-trips —
  // the N×1 version was costing ~600ms of dashboard render time on slow
  // connections even though we only render 3 cards.
  useEffect(() => {
    if (!previewIds) return;
    let cancelled = false;
    fetch(`/api/jobs?ids=${previewIds}`, { signal: AbortSignal.timeout(15_000) })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { jobs?: Job[] }) => d.jobs ?? [])
      .catch(() => null)
      .then(jobs => { if (!cancelled) setPreview({ ids: previewIds, jobs }); });
    return () => { cancelled = true; };
  }, [previewIds]);

  // Post-payment: re-sync user plan from DB so UI updates immediately.
  // Optimistically flips the plan in Zustand based on the URL so the dashboard
  // doesn't render "Upgrade from ₦500" for a user who just paid — then polls
  // the DB until the webhook stamps the real plan, refusing to overwrite the
  // optimistic value with profile.plan='free' until we run out of retries.
  useEffect(() => {
    const subscribed = searchParams.get('subscribed') === '1' || searchParams.get('success') === '1';
    if (!subscribed) return;
    const plan = searchParams.get('plan') ?? 'pro';
    const label = plan === 'daily' ? 'Day Pass' : plan === 'pro_annual' ? 'Pro Annual' : 'Pro Monthly';
    toast(
      plan === 'daily'
        ? `Welcome to ${label}! Apply links and contact emails are unlocked.`
        : `Welcome to ${label}! Full access unlocked.`,
      'success', 7000,
    );

    const optimisticPlan: 'daily' | 'pro' = plan === 'daily' ? 'daily' : 'pro';
    const { updateUser } = useAuthStore.getState();
    updateUser({ plan: optimisticPlan });

    let attempts = 0;
    const maxAttempts = 10;
    async function sync() {
      try {
        // Use getAuthedUserSafe so a transient 401 during a token refresh
        // doesn't silently kill the poll and leave the user stuck on the
        // optimistic plan with no DB reconciliation.
        const { user: authUser, status } = await getAuthedUserSafe(supabase);
        if (status === 'unauthed' || !authUser) return;
        if (status === 'transient') {
          if (attempts < maxAttempts) { attempts++; setTimeout(sync, 1000); }
          return;
        }
        const { data: profile, error } = await supabase
          .from('profiles')
          .select(CLIENT_USER_COLS)
          .eq('id', authUser.id)
          .maybeSingle();
        if (error || !profile) {
          if (attempts < maxAttempts) { attempts++; setTimeout(sync, 1000); }
          return;
        }
        const expiryMs = profile.plan_expires_at ? new Date(profile.plan_expires_at).getTime() : null;
        const hasFutureExpiry = expiryMs !== null && expiryMs >= Date.now();
        // Keep polling while DB still says 'free' AND we have no proof of
        // payment via plan_expires_at. Once verify or webhook lands, the
        // expiry timestamp or the plan column will flip.
        if ((profile.plan ?? 'free') === 'free' && profile.role !== 'admin' && !hasFutureExpiry && plan !== 'free' && attempts < maxAttempts) {
          attempts++;
          setTimeout(sync, 1000);
          return;
        }
        // During the webhook-race window, keep the optimistic plan set before
        // this poll started (paystack callback hint).
        setUser(toClientUser(authUser, profile, optimisticPlan));
      } catch {
        if (attempts < maxAttempts) { attempts++; setTimeout(sync, 1000); }
      }
    }
    sync();
  }, []);

  if (loading) return <DashboardSkeleton />;

  // Fallback prompt instead of `return null` so a transient auth state
  // never presents as a blank "dashboard not loading" page. SessionFallback
  // tells a slow session re-read (Supabase auth cookie still present: offer
  // Reload) apart from a real logout (offer Sign in).
  if (!user) return <SessionFallback next="/dashboard" noun="dashboard" />;

  // Newest first, one row per application, whatever order the store holds
  // (backfills prepend, and older stores may hold duplicates).
  const recentApps = [...new Map(applications.map(a => [a.id, a])).values()]
    .sort((a, b) => (Date.parse(b.appliedAt) || 0) - (Date.parse(a.appliedAt) || 0))
    .slice(0, 3);
  const planLabel  = user.plan === 'daily' ? 'Day Pass' : user.plan === 'pro' ? 'Pro' : user.plan === 'admin' ? 'Admin' : 'Free';
  const completion = user.profileCompletion ?? 20;

  const planNote =
    user.plan === 'free'  ? 'Upgrade to apply to any job' :
    user.plan === 'daily' ? `Apply links and contact emails unlocked for ${DAY_PASS_APPLICATIONS} applications` :
                            'All features unlocked';

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.name.split(' ')[0]}`}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge tone={user.plan === 'free' ? 'neutral' : 'primary'}>{planLabel}</Badge>
            <span>{planNote}</span>
          </span>
        }
        // Log out lives in the sidebar footer and the profile header.
        actions={
          user.plan === 'free' ? (
            <Link href="/pricing" className={buttonVariants({ variant: 'primary' })}>
              <Zap className="h-4 w-4" aria-hidden="true" /> Unlock apply links from {PLAN_PRICE.dayPass}
            </Link>
          ) : undefined
        }
      />

      {/* Stats: live counts from the store, nothing invented. */}
      <section aria-label="Your activity" className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatLink href="/saved" label="Saved jobs" shortLabel="Saved" value={failed.saved && !savedJobIds.length ? '–' : openSaves.length} hint="View saved jobs" icon={<Bookmark />} />
        <StatLink href="/applications" label="Applications" shortLabel="Applied" value={failed.applications && !applications.length ? '–' : new Set(applications.map(a => a.id)).size} hint="Track your progress" icon={<ClipboardList />} />
        <StatLink href="/profile" label="Profile" value={`${completion}%`} hint={completion < 100 ? 'Finish your profile' : 'Complete'} icon={<UserRound />} />
      </section>

      <div className="mt-10 space-y-10">
        <RecommendedJobs />

        {/* Recent applications + saved jobs */}
        <div className="grid gap-6 lg:grid-cols-2">
          <MemberPanel
            title="Recent applications"
            icon={<ClipboardList />}
            headingId="dash-recent-apps"
            actions={<MoreLink href="/applications">View all</MoreLink>}
            bodyClassName="p-0 sm:p-0"
          >
            {recentApps.length === 0 && failed.applications ? (
              <NotLoaded what="applications" href="/applications" />
            ) : recentApps.length === 0 ? (
              <EmptyState
                compact
                art={<ApplicationsArt className="h-20" />}
                title="No applications yet"
                description="Jobs you apply to are tracked here."
                actions={
                  <Link href="/jobs" className={cn(buttonVariants({ variant: 'soft', size: 'sm' }), 'max-sm:h-11')}>
                    Browse jobs
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {recentApps.map(app => (
                  <li key={app.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                    <CompanyAvatar logo={app.companyLogo} company={app.company} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{app.jobTitle}</p>
                      <p className="truncate text-[13px] text-ink-3"><EmployerName company={app.company} />, {formatRelativeDate(app.appliedAt)}</p>
                    </div>
                    <StatusBadge status={app.status} size="sm" className="shrink-0" />
                  </li>
                ))}
              </ul>
            )}
          </MemberPanel>

          <MemberPanel
            title="Saved jobs"
            icon={<Bookmark />}
            headingId="dash-saved"
            actions={<MoreLink href="/saved">View all</MoreLink>}
            bodyClassName="p-0 sm:p-0"
          >
            {savedJobs === null || (failed.saved && !savedJobIds.length) ? (
              <NotLoaded what="saved jobs" href="/saved" />
            ) : savedJobs === undefined ? (
              <div role="status" aria-label="Loading your saved jobs" className="divide-y divide-line">
                {openSaves.slice(0, 3).map(id => (
                  <div key={id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1 space-y-1.5"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
                  </div>
                ))}
              </div>
            ) : savedJobs.length === 0 ? (
              <EmptyState
                compact
                art={<SavedArt className="h-20" />}
                title={savedJobIds.length ? 'Your saved jobs have closed' : 'No saved jobs yet'}
                description="Bookmark a role to come back to it later."
                actions={
                  <Link href="/jobs" className={cn(buttonVariants({ variant: 'soft', size: 'sm' }), 'max-sm:h-11')}>
                    Find jobs
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {savedJobs.map(job => (
                  <li key={job.id}>
                    <Link
                      href={`/jobs/${job.id}`}
                      className="group flex items-center gap-3 px-5 py-3.5 outline-offset-[-2px] transition-colors hover:bg-surface-2 sm:px-6"
                    >
                      <CompanyAvatar logo={job.logo} company={job.company} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink group-hover:text-primary-ink">{job.title}</p>
                        <p className="truncate text-[13px] text-ink-3"><EmployerName company={job.company} />{statedLocation(job.location) && `, ${job.location}`}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-5 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-ink motion-reduce:transition-none" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </MemberPanel>
        </div>

        {/* Rive AI: upload a CV first, then each tool by what it does. */}
        <section aria-labelledby="dash-tools">
          <SectionHeader
            id="dash-tools"
            title="Rive AI"
            description="Find jobs that fit your CV, and prepare each application."
            action={
              completion < 100 ? (
                <MoreLink href="/profile">Finish your profile ({completion}%)</MoreLink>
              ) : undefined
            }
          />
          <Link href={RIVE_HREF} className={cn(buttonVariants({ size: 'lg' }), 'mb-4 w-full sm:w-auto')}>Upload your CV</Link>
          <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
            {CAREER_TOOLS.map(({ href, icon: Icon, label, desc }) => (
              <li key={href} className="min-w-0">
                {/* Icon beside the text on phones; stacked above it in the grid. */}
                <Link
                  href={href}
                  className={cn(cardVariants({ variant: 'interactive', padding: 'none' }), 'group relative flex h-full items-center gap-3.5 p-4 sm:flex-col sm:items-start sm:gap-4 sm:p-5')}
                >
                  <IconBadge tone="primary"><Icon /></IconBadge>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-semibold leading-snug text-ink group-hover:text-primary-ink">{label}</p>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{desc}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-5 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-ink motion-reduce:transition-none sm:absolute sm:right-4 sm:top-5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-3">
            Learning a new skill? <MoreLink href="/courses">Free courses</MoreLink>
          </p>
        </section>

        {/* Featured, when an admin has picked any. The employer name comes
            from /api/jobs, which already masks it for plans that can't see it. */}
        {featured.length > 0 && <section aria-labelledby="dash-featured">
          <SectionHeader
            id="dash-featured"
            title="Featured opportunities"
            description="Roles our team has highlighted from current listings."
            action={<MoreLink href="/jobs">Browse jobs</MoreLink>}
          />
          <ul className="grid gap-3 sm:grid-cols-3">
            {featured.map(job => (
              <li key={job.id} className="min-w-0">
                <Link
                  href={`/jobs/${job.id}`}
                  className={cn(cardVariants({ variant: 'interactive', padding: 'none' }), 'group flex h-full flex-col gap-3 p-4 sm:p-5')}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CompanyAvatar logo={job.logo} company={job.company} size="sm" />
                    <p className="min-w-0 truncate text-[13px] font-semibold text-ink-3"><EmployerName company={job.company} /></p>
                  </div>
                  <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-primary-ink">{job.title}</p>
                  <p className="mt-auto flex min-w-0 items-center gap-1.5 text-[13px] text-ink-3">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{statedLocation(job.location) ?? 'Location not stated'}</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>}
      </div>
    </>
  );
}

/** Stands in for a list the server did not return. The full page has a retry. */
function NotLoaded({ what, href }: { what: string; href: string }) {
  return (
    <p className="px-5 py-6 text-sm text-ink-3 sm:px-6">
      Your {what} didn’t load.{' '}
      <Link href={href} className="font-semibold text-primary-ink underline-offset-4 hover:underline">Open your {what}</Link> to try again.
    </p>
  );
}

/** Mirrors the loaded layout (header, stat tiles, panels) to avoid a jump. */
function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading your dashboard">
      <div className="pb-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-3 h-8 w-72 max-w-full" />
        <Skeleton className="mt-3 h-5 w-56 max-w-full" />
      </div>
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-[132px] rounded-lg sm:h-[104px]" />)}
      </div>
      <div className="mt-10 space-y-4">
        <Skeleton className="h-5 w-48" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-[132px] rounded-lg" />)}
        </div>
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    </div>
  );
}

// Outer page wraps everything in Suspense
export default function DashboardPage() {
  return (
    <MemberPage>
      <VerifyEmailBanner />
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </MemberPage>
  );
}
