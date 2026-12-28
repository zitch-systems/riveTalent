'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  Briefcase, Users, TrendingUp, Banknote, Rss, PlusCircle, RefreshCw, ArrowRight, Zap, Activity,
  CheckCircle2, AlertCircle, Shield, Globe, Trash2, Star, Eye, Smartphone, Wallet, ChevronRight,
  Building2, Database, HelpCircle, Megaphone, Wrench,
} from 'lucide-react';
import { formatNumber, CATEGORY_META } from '@/lib/utils';
import { jobsApi } from '@/lib/api';
import { useUIStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import type { Job } from '@/lib/types';
import { Badge, Container, EmptyState, IconBadge, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import { CompanyLogo } from '@/components/jobs/CompanyLogo';
import {
  DataTable, LoadError, SectionCard, StatTile, SearchInput, TableCard, Td, Th, THead, TableMessageRow,
  relativeOr, rowActionClass, rowDangerClass, rowClass,
} from './_components/admin-ui';
import { confirmDialog } from './_components/confirm';

// Result of one health probe. 'unknown' means the probe could not tell (for
// example the database check when the stats route itself was unreachable);
// it is never shown as healthy.
type Check = 'checking' | 'ok' | 'failed' | 'unknown';

const CHECK_META: Record<Check, { label: string; tone: 'success' | 'danger' | 'neutral' }> = {
  checking: { label: 'Checking…', tone: 'neutral' },
  ok:       { label: 'OK',        tone: 'success' },
  failed:   { label: 'Problem',   tone: 'danger'  },
  unknown:  { label: 'Unknown',   tone: 'neutral' },
};

interface Stats {
  jobs:    number;
  users:   number;
  pro:     number;
  daily:   number;
  mrr:     number;
  newToday: number;
  // 30-day signup trend: one bucket per day, oldest first.
  signups30d: number[];
  // Mobile-app users (distinct users with a registered device) + platform split.
  mobile:  number;
  ios:     number;
  android: number;
}

// GET /api/admin/health. A part that is null could not be read.
interface Imports { last: string | null; failing: number; total?: number }
interface PlatformHealth { missing: string[] | null; feeds: Imports | null; boards: Imports | null; errorReports: boolean }

/** Feeds are read once a day, company boards every 15 minutes. */
function isLate(part: Imports, hours: number): boolean {
  return !part.last || Date.now() - Date.parse(part.last) > hours * 3_600_000;
}

// The sync/reconcile handlers report with a leading status glyph; show that
// as an alert tone and keep the message text itself.
function describeResult(msg: string): { tone: 'danger' | 'warning' | 'success' | 'primary'; text: string } {
  if (msg.startsWith('❌')) return { tone: 'danger', text: msg.replace(/^❌\s*/u, '') };
  if (msg.startsWith('⚠')) return { tone: 'warning', text: msg.replace(/^⚠\uFE0F?\s*/u, '') };
  if (msg.startsWith('✅')) return { tone: 'success', text: msg.replace(/^✅\s*/u, '') };
  return { tone: 'primary', text: msg };
}

export default function AdminPage() {
  const { toast } = useUIStore();
  const [stats,   setStats]   = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [reconciling, setReconciling] = useState(false);
  const [jobSearch, setJobSearch] = useState('');
  const [recentJobs, setRecentJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  // Each probe reports what it actually saw; nothing starts out green.
  const [health, setHealth] = useState<{ db: Check; statsApi: Check; jobsApi: Check }>({
    db: 'checking', statsApi: 'checking', jobsApi: 'checking',
  });
  const [platform, setPlatform] = useState<PlatformHealth | null | 'loading'>('loading');
  const paystackKeySet = !!process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

  useEffect(() => {
    fetch('/api/admin/health', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .then(setPlatform, () => setPlatform(null));
  }, []);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setStatsError(null);
    setHealth(h => ({ ...h, db: 'checking', statsApi: 'checking' }));
    // The v16 column-level revoke on jobs means the browser-side
    // supabase-js client (anon / authenticated role) gets 401 for any
    // SELECT on jobs. /api/admin/stats runs the same queries under
    // service_role and returns everything the dashboard needs in one
    // round-trip. requireAdmin() inside the route also honors the
    // suspended-admin kill-switch.
    let reached = false;
    try {
      const res  = await fetch('/api/admin/stats', { cache: 'no-store' });
      reached = true;
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data?.totalJobs !== 'number') {
        setHealth(h => ({ ...h, statsApi: 'failed', db: 'unknown' }));
        throw new Error('The stats service sent an unexpected response.');
      }
      if (!res.ok) {
        // 503 = the route ran but its database queries failed. Any other
        // status (401/403/500) says nothing reliable about the database.
        setHealth(h => ({ ...h, statsApi: 'failed', db: res.status === 503 ? 'failed' : 'unknown' }));
        throw new Error(data?.error ?? `Admin stats failed (${res.status})`);
      }
      setStats({
        jobs:       Number(data.totalJobs   ?? 0),
        users:      Number(data.activeUsers ?? 0),
        pro:        Number(data.pro         ?? 0),
        daily:      Number(data.daily       ?? 0),
        mrr:        Number(data.mrr         ?? 0),
        newToday:   Number(data.newToday    ?? 0),
        signups30d: Array.isArray(data.signups30d) ? data.signups30d : Array(30).fill(0),
        mobile:     Number(data.mobileUsers  ?? 0),
        ios:        Number(data.iosUsers     ?? 0),
        android:    Number(data.androidUsers ?? 0),
      });
      setHealth(h => ({ ...h, statsApi: 'ok', db: 'ok' }));
    } catch (err: any) {
      setStats(null);
      if (!reached) setHealth(h => ({ ...h, statsApi: 'failed', db: 'unknown' }));
      setStatsError(err?.message ?? 'Admin statistics are unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Recent jobs panel — real DB rows only. Fetches /api/jobs directly rather
  // than jobsApi.getJobs, which falls back to demo fixtures on failure: a
  // failed request must read as an error here, not as a list of fake jobs.
  const loadRecentJobs = useCallback(async () => {
    setJobsLoading(true);
    setJobsError(false);
    setHealth(h => ({ ...h, jobsApi: 'checking' }));
    try {
      const res = await fetch('/api/jobs?sort=newest&page=1&perPage=8');
      if (!res.ok) throw new Error('load_failed');
      const data = await res.json();
      setRecentJobs(Array.isArray(data.jobs) ? data.jobs : []);
      setHealth(h => ({ ...h, jobsApi: 'ok' }));
    } catch {
      setRecentJobs([]);
      setJobsError(true);
      setHealth(h => ({ ...h, jobsApi: 'failed' }));
    } finally {
      setJobsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadRecentJobs();
  }, [loadStats, loadRecentJobs]);

  async function handleSync() {
    setSyncing(true);
    setSyncResult(null);
    try {
      // /api/cron/ingest is gated by CRON_SECRET (server-to-server) and
      // returned 401 here, causing the toast to render
      // "Synced! undefined new jobs added" while nothing actually happened.
      // /api/admin/ingest-now is the admin-cookie path that the audit
      // log + revalidate hooks know about — it shells out to the same
      // runIngest pipeline so the result shape is identical.
      const res = await fetch('/api/admin/ingest-now', { method: 'POST' });
      if (!res.ok) {
        const err = await res.text().catch(() => '');
        setSyncResult(`❌ Sync failed (${res.status}). ${err.slice(0, 100)}`);
        return;
      }
      const data = await res.json();
      if (data.skipped) {
        setSyncResult(`⚠ Skipped — another ingest is running. ${data.reason ?? ''}`);
      } else {
        const added = Number(data.totalAdded ?? 0);
        setSyncResult(`✅ Synced! ${added.toLocaleString()} new jobs added.`);
      }
    } catch (err: any) {
      setSyncResult(`❌ Sync failed. ${err?.message ?? 'Check console.'}`);
    } finally {
      // In finally so the early return on a failed response can't leave the
      // button stuck on "Syncing…".
      setSyncing(false);
    }
  }

  // Sweep recent successful Paystack charges and credit any "paid but not
  // reflected" users (redirect dropped + webhook missed). Idempotent server-side.
  async function handleReconcile() {
    setReconciling(true);
    setSyncResult(null);
    try {
      const res  = await fetch('/api/admin/reconcile-payments', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setSyncResult(`❌ Reconcile failed (${res.status}). ${data?.error ?? ''}`);
        return;
      }
      const alreadyOk = (data.skippedRecorded ?? 0) + (data.skippedActive ?? 0);
      setSyncResult(`✅ Reconcile done — credited ${data.credited ?? 0} of ${data.checked ?? 0} checked · ${alreadyOk} already OK${data.needsAttention ? ` · ${data.needsAttention} paid but not credited: compare Payments with Paystack` : ''}${data.errors ? ` · ${data.errors} errors` : ''}.`);
    } catch (err: any) {
      setSyncResult(`❌ Reconcile failed. ${err?.message ?? 'Check console.'}`);
    } finally {
      setReconciling(false);
    }
  }

  const filteredJobs = recentJobs.filter(j =>
    !jobSearch || j.title.toLowerCase().includes(jobSearch.toLowerCase()) || j.company.toLowerCase().includes(jobSearch.toLowerCase())
  );

  async function handleDeleteJob(job: Job) {
    const id = job.id;
    const ok = await confirmDialog({
      title: 'Delete this job?',
      description: <>“{job.title}” at {job.company} is removed from the site. This can’t be undone.</>,
      confirmLabel: 'Delete job',
    });
    if (ok === null) return;
    try {
      await jobsApi.deleteJob(id);
      setRecentJobs(prev => prev.filter(j => j.id !== id));
      toast('Job deleted', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Could not delete job.', 'error');
    }
  }

  async function handleToggleFeatured(job: Job) {
    try {
      await jobsApi.updateJob(job.id, { featured: !job.featured });
      setRecentJobs(prev => prev.map(j => j.id === job.id ? { ...j, featured: !job.featured } : j));
    } catch (err: any) {
      toast(err?.message ?? 'Could not update featured status.', 'error');
    }
  }

  const cards = stats ? [
    { label: 'Total jobs',   value: formatNumber(stats.jobs),    sub: `${formatNumber(stats.newToday)} posted today`, icon: <Briefcase />,  tone: 'primary' as const, href: '/admin/jobs' },
    { label: 'Total users',  value: formatNumber(stats.users),   sub: 'registered accounts', icon: <Users />,      tone: 'primary' as const, href: '/admin/users' },
    { label: 'Mobile users', value: formatNumber(stats.mobile),  sub: `${stats.ios} iOS · ${stats.android} Android`, icon: <Smartphone />, tone: 'neutral' as const, href: '/admin/users' },
    { label: 'Paid users',   value: formatNumber(stats.pro + stats.daily), sub: `${stats.pro} pro · ${stats.daily} day`, icon: <TrendingUp />, tone: 'success' as const, href: '/admin/subscriptions' },
    { label: 'Est. MRR (₦)', value: `₦${formatNumber(stats.mrr)}`, sub: 'monthly recurring', icon: <Wallet />, tone: 'success' as const, href: '/admin/analytics' },
  ] : [];

  const result = syncResult ? describeResult(syncResult) : null;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader
        title="Overview"
        description="Live data from your Supabase database."
        actions={
          // Mobile: 2-col grid of full-width tap targets (Post job spans the
          // row); sm+: inline row.
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button variant="secondary" size="sm" onClick={handleSync} disabled={syncing} className="h-11 sm:h-9">
              <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} aria-hidden="true" />
              <span className="truncate">{syncing ? 'Syncing…' : 'Sync jobs'}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={handleReconcile} disabled={reconciling} className="h-11 sm:h-9">
              <Banknote className={cn('h-4 w-4', reconciling && 'animate-pulse')} aria-hidden="true" />
              <span className="truncate">{reconciling ? 'Reconciling…' : 'Reconcile'}</span>
            </Button>
            <Link href="/admin/jobs/new" className={buttonVariants({ size: 'sm', className: 'col-span-2 h-11 sm:col-span-1 sm:h-9' })}>
              <PlusCircle className="h-4 w-4" aria-hidden="true" /> Post job
            </Link>
          </div>
        }
      />

      {result && (
        <InlineAlert tone={result.tone} className="mb-6"
          icon={result.tone === 'success' ? <CheckCircle2 /> : <AlertCircle />}>
          {result.text}
        </InlineAlert>
      )}

      {/* Stats */}
      {loading ? (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5" aria-busy="true">
          {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className={cn('h-[112px] rounded-lg', i === 5 && 'col-span-2 lg:col-span-1')} />)}
        </div>
      ) : stats ? (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          {cards.map(c => (
            // 5 cards in a 2-col mobile grid leaves the last one orphaned — let
            // the MRR card span the full width so the row reads as intentional.
            <StatTile key={c.label} label={c.label} value={c.value} hint={c.sub} icon={c.icon} tone={c.tone} href={c.href}
              className={cn(c.label.includes('MRR') && 'col-span-2 lg:col-span-1')} />
          ))}
        </div>
      ) : (
        <LoadError className="mb-6" title="Statistics are unavailable" onRetry={loadStats} retrying={loading}>
          {statsError ?? 'The stats service did not answer.'} No figures are shown rather than zeros that could be mistaken for real numbers.
        </LoadError>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* 30-day signup sparkline */}
          {stats && stats.signups30d.some(n => n > 0) && (
            <SectionCard
              title="Signups, last 30 days"
              icon={<TrendingUp />}
              iconTone="primary"
              actions={
                <p className="text-[13px] text-ink-3 tabular">
                  <span className="font-semibold text-ink">{stats.signups30d.reduce((a, b) => a + b, 0)}</span> total
                  <span className="mx-1.5 text-ink-5" aria-hidden="true">·</span>
                  last 7d: <span className="font-semibold text-ink">{stats.signups30d.slice(-7).reduce((a, b) => a + b, 0)}</span>
                </p>
              }
            >
              <Sparkline values={stats.signups30d} />
              <div className="mt-2 flex justify-between text-xs text-ink-4">
                <span>30 days ago</span>
                <span>Today</span>
              </div>
            </SectionCard>
          )}

          {/* Recent jobs with search + row actions */}
          <TableCard
            toolbar={
              <>
                <h2 className="mr-auto text-[15px] font-bold tracking-[-0.01em] text-ink">Recent jobs</h2>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <SearchInput value={jobSearch} onChange={e => setJobSearch(e.target.value)} placeholder="Filter jobs…"
                    aria-label="Filter recent jobs" wrapperClassName="flex-1 sm:w-56 sm:flex-none" />
                  <Link href="/admin/jobs" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-11 shrink-0 md:h-9' })}>
                    Manage all <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            }
          >
            <DataTable caption="Most recently posted jobs">
              <THead>
                <tr>
                  <Th>Job</Th>
                  <Th className="hidden sm:table-cell">Category</Th>
                  <Th className="hidden sm:table-cell">Posted</Th>
                  <Th className="text-right"><span className="sr-only">Actions</span></Th>
                </tr>
              </THead>
              <tbody>
                {jobsLoading && [1, 2, 3].map(i => (
                  <tr key={i} className={rowClass}>
                    <Td colSpan={4}><Skeleton className="h-9" /></Td>
                  </tr>
                ))}
                {!jobsLoading && filteredJobs.slice(0, 8).map(job => {
                  const cat = CATEGORY_META[job.category as keyof typeof CATEGORY_META] ?? CATEGORY_META['other'];
                  return (
                    <tr key={job.id} className={rowClass}>
                      <Td className="max-w-0 w-full">
                        <div className="flex min-w-0 items-center gap-3">
                          <CompanyLogo src={job.logo} company={job.company} size={32} />
                          <div className="min-w-0">
                            <div className="flex items-start gap-1.5 sm:items-center">
                              <p className="line-clamp-2 font-semibold text-ink sm:line-clamp-1">{job.title}</p>
                              {job.featured && (
                                <>
                                  <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-warning-ink text-warning-ink sm:mt-0" aria-hidden="true" />
                                  <span className="sr-only">Featured</span>
                                </>
                              )}
                            </div>
                            <p className="truncate text-xs text-ink-4">{job.company}</p>
                          </div>
                        </div>
                      </Td>
                      <Td className="hidden sm:table-cell"><Badge size="sm">{cat.label}</Badge></Td>
                      <Td className="hidden whitespace-nowrap text-ink-3 sm:table-cell">{relativeOr(job.posted, '—')}</Td>
                      <Td className="py-2">
                        <div className="flex items-center justify-end gap-0.5">
                          <Link href={`/jobs/${job.id}`} target="_blank" className={rowActionClass}
                            aria-label={`View “${job.title}” (opens in new tab)`} title="View">
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <button onClick={() => handleToggleFeatured(job)}
                            aria-label={`${job.featured ? 'Unfeature' : 'Feature'} “${job.title}”`} aria-pressed={!!job.featured}
                            title={job.featured ? 'Unfeature' : 'Feature'}
                            className={cn(rowActionClass, job.featured && 'text-warning-ink')}>
                            <Star className={cn('h-4 w-4', job.featured && 'fill-warning-ink text-warning-ink')} aria-hidden="true" />
                          </button>
                          <button onClick={() => handleDeleteJob(job)} className={rowDangerClass}
                            aria-label={`Delete “${job.title}”`} title="Delete">
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </Td>
                    </tr>
                  );
                })}
                {!jobsLoading && jobsError && (
                  <TableMessageRow colSpan={4}>
                    <LoadError className="my-2" title="Couldn’t load recent jobs" onRetry={loadRecentJobs}>
                      The jobs API did not answer, so this list is empty for now. It does not mean there are no jobs.
                    </LoadError>
                  </TableMessageRow>
                )}
                {!jobsLoading && !jobsError && filteredJobs.length === 0 && (
                  <TableMessageRow colSpan={4}>
                    <EmptyState compact
                      art={<SearchArt className="h-20" />}
                      title={recentJobs.length === 0 ? 'No jobs in the database yet' : 'No jobs match your search'}
                      description={recentJobs.length === 0 ? 'Run a sync to pull jobs from your sources.' : 'Try a different title or company.'}
                      actions={recentJobs.length === 0
                        ? <Button size="sm" onClick={handleSync} disabled={syncing}><RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} aria-hidden="true" /> {syncing ? 'Syncing…' : 'Sync jobs'}</Button>
                        : <Button size="sm" variant="secondary" onClick={() => setJobSearch('')}>Clear filter</Button>}
                    />
                  </TableMessageRow>
                )}
              </tbody>
            </DataTable>
          </TableCard>
        </div>

        <div className="min-w-0 space-y-6">
          {/* Quick actions */}
          <SectionCard title="Quick actions" bodyClassName="p-2">
            <ul>
              {[
                { title: 'Add job sources',      desc: 'Add RSS feeds or ATS URLs to auto-import jobs', href: '/admin/sources',        icon: <Rss /> },
                { title: 'Bulk company import',  desc: 'Paste 500 career page URLs and detect ATS',     href: '/admin/company-import', icon: <Zap /> },
                { title: 'Manage users',         desc: 'View users, upgrade plans, search accounts',   href: '/admin/users',          icon: <Users /> },
              ].map(a => (
                <li key={a.href}>
                  <Link href={a.href} className="group flex items-center gap-3 rounded-md p-3 transition-colors hover:bg-surface-2">
                    <IconBadge tone="primary" size="sm">{a.icon}</IconBadge>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{a.title}</span>
                      <span className="block text-[13px] text-ink-3">{a.desc}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-5 transition-transform group-hover:translate-x-0.5 group-hover:text-ink-3 motion-reduce:transition-none" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </SectionCard>

          {/* System health — each row shows what its probe actually saw. */}
          <SectionCard title="System health" icon={<Activity />} iconTone="primary" bodyClassName="p-0"
            description="Checked when this page loads.">
            <ul>
              <HealthRow label="Database" icon={<Database />}
                {...probe(health.db, 'Stats queries succeeded.', 'The stats route reported failed database queries.')} />
              <HealthRow label="Admin stats API" icon={<Zap />}
                {...probe(health.statsApi, 'Answered normally.', 'Request failed or returned an error.')} />
              <HealthRow label="Jobs API" icon={<Globe />}
                {...probe(health.jobsApi, 'Answered normally.', 'Request failed or returned an error.')} />
              <PlatformRows platform={platform} />
              <HealthRow label="Paystack public key" icon={<Shield />} {...setting(paystackKeySet)}
                text="Build setting only; payments themselves are not tested here." />
            </ul>
          </SectionCard>
        </div>
      </div>
    </Container>
  );
}

function PlatformRows({ platform }: { platform: PlatformHealth | null | 'loading' }) {
  const known = platform === 'loading' ? null : platform;
  const state = (value: Check): Check => (platform === 'loading' ? 'checking' : value);
  const imports = (part: Imports | null | undefined, hours: number, often: string, failing: string) => {
    if (!part) return probe(state('unknown'), '', '');
    const late = isLate(part, hours);
    const mostFail = part.failing * 2 > (part.total ?? Infinity);
    const text = [
      `Last read ${relativeOr(part.last, 'never')}.`,
      part.failing > 0 && `${part.failing} ${failing}`,
      late && `They should be read ${often}.`,
    ].filter(Boolean).join(' ');
    return probe(state(late || mostFail ? 'failed' : 'ok'), text, text);
  };
  const missing = known?.missing;

  return (
    <>
      <HealthRow label="Database updates" icon={<Wrench />}
        {...probe(state(!missing ? 'unknown' : missing.length > 0 ? 'failed' : 'ok'),
          'Everything the site needs is installed.',
          `Not installed yet, so these do not work: ${missing?.join(', ')}.`)} />
      <HealthRow label="Job feeds" icon={<Rss />} {...imports(known?.feeds, 26, 'every day', 'failed last time: see Sources.')} />
      <HealthRow label="Company boards" icon={<Building2 />} {...imports(known?.boards, 3, 'every 15 minutes', 'are paused after an error.')} />
      {known && (
        <HealthRow label="Error reports" icon={<Megaphone />} {...setting(known.errorReports)}
          text={known.errorReports ? 'Server errors are sent to your webhook.' : 'Set ERROR_REPORT_URL to a Slack or Discord webhook to hear about server errors.'} />
      )}
    </>
  );
}

function probe(state: Check, ok: string, failed: string) {
  return {
    badge: CHECK_META[state],
    text: { ok, failed, checking: 'Checking…', unknown: 'Could not be checked.' }[state],
  };
}

function setting(set: boolean) {
  return { badge: set ? { label: 'Set', tone: 'success' as const } : { label: 'Not set', tone: 'warning' as const } };
}

function HealthRow({ label, icon, badge, text }: {
  label: string; icon: ReactNode; text: string;
  badge: { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' };
}) {
  const Icon = badge.tone === 'success' ? CheckCircle2 : badge.tone === 'neutral' ? HelpCircle : AlertCircle;
  return (
    <li className="flex items-center gap-3 border-t border-line px-4 py-3 first:border-t-0 sm:px-5">
      <span className="text-ink-4 [&_svg]:h-4 [&_svg]:w-4" aria-hidden="true">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink-2">{label}</span>
        <span className="block text-[13px] text-ink-3 [overflow-wrap:anywhere]">{text}</span>
      </span>
      <Badge tone={badge.tone} size="sm"><Icon className="h-3 w-3" aria-hidden="true" /> {badge.label}</Badge>
    </li>
  );
}

// Tiny dependency-free sparkline. Renders one bar per value, scaled to the
// max value in the series. A flat zero series renders as a faint baseline.
function Sparkline({ values, height = 72 }: { values: number[]; height?: number }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-[3px]" style={{ height }} role="img"
      aria-label={`Daily signups over the last ${values.length} days, peak ${max}`}>
      {values.map((v, i) => {
        const pct = (v / max) * 100;
        return (
          <div
            key={i}
            title={`Day ${i + 1}: ${v}`}
            className="flex-1 rounded-t-[3px] bg-primary/75 transition-colors hover:bg-primary"
            style={{ height: `${Math.max(pct, 2)}%`, minWidth: 4 }}
          />
        );
      })}
    </div>
  );
}
