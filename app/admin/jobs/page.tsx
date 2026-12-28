'use client';
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PlusCircle, Trash2, Eye, FileText, Star, AlertCircle, RotateCw, CircleCheck } from 'lucide-react';
import { jobsApi } from '@/lib/api';
import { useUIStore } from '@/lib/store';
import { ADMIN_REMOVED, COMPANY_REMOVED } from '@/lib/jobs-visibility';
import { isSafeOpenUrl } from '@/lib/safe-url';
import { CATEGORY_META, cn } from '@/lib/utils';
import type { Job } from '@/lib/types';
import { Badge, Container, EmptyState, IconBadge, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import { CompanyLogo } from '@/components/jobs/CompanyLogo';
import {
  DataTable, Pager, SearchInput, Segmented, SegmentedButton, TableCard, TableMessageRow, Td, Th, THead,
  relativeOr, rowActionClass, rowClass, rowDangerClass,
} from '../_components/admin-ui';
import { confirmDialog } from '../_components/confirm';

const PER_PAGE = 50;

// Moderation views. "Live" is the public listing (active, unexpired,
// unflagged); the others ask /api/jobs for its admin-gated visibility
// override. Without them this screen could only ever show what a visitor
// sees — so the rows the ingest flags as suspected scams, and everything the
// 60-day staleness sweep retired, were unreachable from the admin UI even
// though the flag exists specifically for an admin to act on.
const VIEWS = [
  { key: '',         label: 'Live' },
  { key: 'all',      label: 'All' },
  { key: 'flagged',  label: 'Flagged' },
  { key: 'inactive', label: 'Inactive' },
  // AI Discovery saves its listings hidden; they wait here until an admin
  // checks each against a real posting and publishes it.
  { key: 'review',   label: 'Awaiting review' },
] as const;
type ViewKey = (typeof VIEWS)[number]['key'];

const flagText = (reason?: string | null) =>
  reason === ADMIN_REMOVED || reason === COMPANY_REMOVED ? 'removed by an admin' : `flagged by the scam screen: ${reason ?? 'no reason recorded'}`;

/** What to check before publishing a hidden job. The public page only shows live ones. */
function JobDetails({ job }: { job: Job }) {
  const link = (label: string, url?: string | null) => (
    <div className="min-w-0">
      <dt className="text-xs text-ink-4">{label}</dt>
      <dd className="break-all">
        {url && isSafeOpenUrl(url)
          ? <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-ink underline underline-offset-2">{url}</a>
          : url || 'None'}
      </dd>
    </div>
  );
  return (
    <div className="space-y-4 text-[13px] text-ink-2">
      {job.flagged && <p>Hidden: {flagText(job.flaggedReason)}.</p>}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {link('Apply link', job.applyUrl)}
        {job.applyEmail && link('Apply email', job.applyEmail)}
        {link('Found at', job.sourceUrl)}
        <div><dt className="text-xs text-ink-4">Location</dt><dd>{job.location || 'Not given'}</dd></div>
      </dl>
      <p className="max-h-72 overflow-y-auto whitespace-pre-line break-words rounded-md border border-line bg-surface p-3 leading-relaxed">
        {job.description?.trim() || 'No description.'}
      </p>
    </div>
  );
}

export default function AdminJobsPage() {
  const { toast } = useUIStore();
  const [jobs, setJobs]         = useState<Job[]>([]);
  const [total, setTotal]       = useState(0);
  const [pages, setPages]       = useState(1);
  const [page, setPage]         = useState(1);
  const [q, setQ]               = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);
  // AI Discovery links here with ?view=review after a save.
  const linkedView = useSearchParams()?.get('view');
  const [view, setView]         = useState<ViewKey>(
    VIEWS.find(x => x.key === linkedView)?.key ?? '',
  );
  const [publishing, setPublishing] = useState<string | null>(null);
  const [openId, setOpenId]     = useState<string | null>(null);
  // Bumped by Retry so the fetch re-runs even when the query, page and view
  // are unchanged (setting them to their current values would not).
  const [reloadKey, setReloadKey] = useState(0);

  // Debounce the search box and reset to page 1 whenever the query changes.
  // The previous version filtered the 50 already-loaded rows client-side, so
  // an admin searching the 107k-row table could only ever match the newest 50
  // and could never reach — let alone feature/delete — any older job.
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedQ(q.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [q]);

  // Server-side fetch on query/page change. Hits /api/jobs directly (not
  // jobsApi.getJobs) so an API/DB failure surfaces as a real error state
  // instead of silently rendering MOCK_JOBS — critical on this screen because
  // acting on a mock row (id 'j1') would fire a doomed DELETE against a uuid
  // column and leave the row half-managed.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    const params = new URLSearchParams({ page: String(page), perPage: String(PER_PAGE) });
    if (debouncedQ) params.set('q', debouncedQ);
    if (view) params.set('visibility', view);
    fetch(`/api/jobs?${params.toString()}`)
      .then(async res => {
        if (!res.ok) throw new Error('load_failed');
        return res.json();
      })
      .then(data => {
        if (cancelled) return;
        setJobs(data.jobs ?? []);
        setTotal(data.total ?? 0);
        setPages(Math.max(1, data.pages ?? 1));
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [debouncedQ, page, view, reloadKey]);

  async function handleDelete(id: string) {
    const job = jobs.find(j => j.id === id);
    const ok = await confirmDialog({
      title: 'Remove this job?',
      description: job
        ? <>“{job.title}” at {job.company} disappears from the site and stays hidden when its source is refreshed. You can bring it back from the Flagged list.</>
        : 'The job disappears from the site. You can bring it back from the Flagged list.',
      confirmLabel: 'Remove job',
    });
    if (ok === null) return;
    setDeleting(id);
    try {
      await jobsApi.deleteJob(id);
      setJobs(prev => prev.filter(j => j.id !== id));
      setTotal(t => Math.max(0, t - 1));
      toast('Job removed', 'success');
    } catch (err: any) {
      // Without this, a failed delete left the row's button disabled forever
      // with no feedback (setDeleting(null) never ran).
      toast(err?.message ?? 'Failed to delete job', 'error');
    } finally {
      setDeleting(null);
    }
  }

  async function publish(job: Job) {
    const ok = await confirmDialog({
      title: 'Publish this listing?',
      description: job.source === 'ai-discovery'
        ? <>“{job.title}” at {job.company} was written by AI Discovery. Publish it only if you found the same role on the employer’s own site and its apply link works. It goes live to job seekers straight away.</>
        : <>“{job.title}” at {job.company} is closed. Publishing opens it to job seekers again straight away.</>,
      confirmLabel: 'Publish',
    });
    if (ok === null) return;
    setPublishing(job.id);
    try {
      await jobsApi.updateJob(job.id, { isActive: true });
      if (view === 'review' || view === 'inactive') {
        setJobs(prev => prev.filter(j => j.id !== job.id));
        setTotal(t => Math.max(0, t - 1));
      } else {
        setJobs(prev => prev.map(j => j.id === job.id ? { ...j, isActive: true } : j));
      }
      toast('Listing published', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Failed to publish listing', 'error');
    } finally {
      setPublishing(null);
    }
  }

  async function clearFlag(job: Job) {
    const ok = await confirmDialog({
      title: 'Show this job on the site?',
      description: <>“{job.title}” at {job.company} is hidden ({flagText(job.flaggedReason)}). Clear the flag only if you have checked that the job is real.</>,
      confirmLabel: 'Show job',
      tone: 'primary',
    });
    if (ok === null) return;
    setPublishing(job.id);
    try {
      await jobsApi.updateJob(job.id, { flagged: false, isActive: true });
      if (view === 'flagged' || view === 'inactive') {
        setJobs(prev => prev.filter(j => j.id !== job.id));
        setTotal(t => Math.max(0, t - 1));
      } else {
        setJobs(prev => prev.map(j => j.id === job.id ? { ...j, flagged: false, isActive: true } : j));
      }
      toast('The job is on the site again', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Failed to clear the flag', 'error');
    } finally {
      setPublishing(null);
    }
  }

  async function toggleFeatured(job: Job) {
    if (toggling) return; // ignore rapid re-clicks while a PATCH is in flight
    setToggling(job.id);
    try {
      const updated = await jobsApi.updateJob(job.id, { featured: !job.featured });
      // Trust the server's returned value rather than blindly flipping local
      // state, so the star can't desync from the DB.
      const featured = updated?.featured ?? !job.featured;
      setJobs(prev => prev.map(j => j.id === job.id ? { ...j, featured } : j));
    } catch (err: any) {
      toast(err?.message ?? 'Failed to update job', 'error');
    } finally {
      setToggling(null);
    }
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const rangeEnd   = (page - 1) * PER_PAGE + jobs.length;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader
        title="Manage jobs"
        description={
          <span className="tabular">
            {total.toLocaleString()} jobs{debouncedQ ? ' match' : ' in database'}
            {total > 0 && ` · showing ${rangeStart.toLocaleString()}–${rangeEnd.toLocaleString()}`}
          </span>
        }
        actions={
          <Link href="/admin/jobs/new" className={buttonVariants({ size: 'sm', className: 'h-11 w-full sm:h-9 sm:w-auto' })}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" /> Post new job
          </Link>
        }
      />

      <TableCard
        toolbar={
          <>
            {/* Search — server-side across the whole table */}
            <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search all jobs…"
              aria-label="Search jobs by title or company" wrapperClassName="w-full sm:max-w-sm sm:flex-1" />
            <Segmented label="Job visibility" className="sm:ml-auto">
              {VIEWS.map(v => (
                <SegmentedButton key={v.key || 'live'} onClick={() => { setView(v.key); setPage(1); }}
                  active={view === v.key}>
                  {v.label}
                </SegmentedButton>
              ))}
            </Segmented>
          </>
        }
        footer={!loading && !error && pages > 1 ? (
          <Pager
            summary={<>Page {page.toLocaleString()} of {pages.toLocaleString()}{total > pages * PER_PAGE && '. Search to reach older jobs'}</>}
            onPrev={() => setPage(p => Math.max(1, p - 1))} prevDisabled={page <= 1}
            onNext={() => setPage(p => Math.min(pages, p + 1))} nextDisabled={page >= pages}
          />
        ) : undefined}
      >
        <DataTable caption="Jobs">
          <THead>
            <tr>
              <Th>Job</Th>
              <Th className="hidden sm:table-cell">Category</Th>
              <Th className="hidden sm:table-cell">Posted</Th>
              <Th className="text-right">Actions</Th>
            </tr>
          </THead>
          <tbody>
            {loading ? (
              [1, 2, 3, 4, 5].map(i => (
                <tr key={i} className={rowClass}>
                  <Td colSpan={4}><Skeleton className="h-10" /></Td>
                </tr>
              ))
            ) : error ? (
              <TableMessageRow colSpan={4}>
                <EmptyState compact
                  art={<IconBadge tone="danger" size="lg"><AlertCircle /></IconBadge>}
                  title="Couldn’t load jobs"
                  description="Something went wrong reaching the database. Try again in a moment."
                  actions={
                    <Button size="sm" onClick={() => setReloadKey(k => k + 1)}>
                      <RotateCw className="h-4 w-4" aria-hidden="true" /> Retry
                    </Button>
                  }
                />
              </TableMessageRow>
            ) : jobs.length === 0 ? (
              <TableMessageRow colSpan={4}>
                <EmptyState compact
                  art={<SearchArt className="h-20" />}
                  title={debouncedQ
                    ? `No jobs match “${debouncedQ}”`
                    : view === 'flagged'  ? 'No flagged jobs — nothing to review'
                    : view === 'inactive' ? 'No inactive jobs'
                    : view === 'review'   ? 'No AI listings awaiting review'
                    : 'No jobs found'}
                  description={debouncedQ ? 'Try a different title or company.' : 'Post a job to get started.'}
                  actions={debouncedQ
                    ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button>
                    : <Link href="/admin/jobs/new" className={buttonVariants({ size: 'sm' })}><PlusCircle className="h-4 w-4" aria-hidden="true" /> Post a job</Link>}
                />
              </TableMessageRow>
            ) : (
              jobs.map(job => {
                const cat = CATEGORY_META[job.category as keyof typeof CATEGORY_META] ?? CATEGORY_META['other'];
                const live = job.isActive !== false && !job.flagged;
                const open = openId === job.id;
                return (
                  <Fragment key={job.id}>
                  <tr className={rowClass}>
                    <Td className="w-full max-w-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <CompanyLogo src={job.logo} company={job.company ?? '?'} size={32} />
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-start gap-1.5 sm:items-center">
                            <p className="line-clamp-2 font-semibold text-ink sm:line-clamp-1">{job.title}</p>
                            {job.featured && (
                              <>
                                <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-warning-ink text-warning-ink sm:mt-0" aria-hidden="true" />
                                <span className="sr-only">Featured</span>
                              </>
                            )}
                            {job.flagged && (
                              <Badge tone="danger" size="sm" className="shrink-0"
                                title={flagText(job.flaggedReason)}>
                                Flagged
                              </Badge>
                            )}
                            {job.isActive === false && (
                              <Badge size="sm" className="shrink-0">
                                {job.source === 'ai-discovery' ? 'Awaiting review' : 'Inactive'}
                              </Badge>
                            )}
                          </div>
                          <p className="line-clamp-2 text-xs text-ink-4 sm:line-clamp-1">
                            {job.company}
                            <span className="sm:hidden"> · {cat.label} · {relativeOr(job.posted, '—')}</span>
                          </p>
                        </div>
                      </div>
                    </Td>
                    <Td className="hidden sm:table-cell"><Badge size="sm">{cat.label}</Badge></Td>
                    <Td className="hidden whitespace-nowrap text-ink-3 sm:table-cell">{relativeOr(job.posted, '—')}</Td>
                    <Td className="py-2">
                      <div className="flex items-center justify-end gap-0.5">
                        {live ? (
                          <Link href={`/jobs/${job.id}`} target="_blank" aria-label={`View “${job.title}” (opens in new tab)`}
                            title="View" className={rowActionClass}>
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        ) : (
                          <button onClick={() => setOpenId(open ? null : job.id)} aria-expanded={open}
                            aria-label={`Details of “${job.title}”`} title="Details"
                            className={cn(rowActionClass, open && 'text-primary-ink')}>
                            <FileText className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        {/* An imported job opens again by itself when its source lists it. */}
                        {job.isActive === false && !job.flagged && (job.source === 'ai-discovery' || job.source === 'manual') && (
                          <button onClick={() => publish(job)} disabled={publishing === job.id}
                            aria-label={`Publish “${job.title}”`} title="Publish"
                            className={cn(rowActionClass, 'text-success-ink')}>
                            <CircleCheck className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        {job.flagged && (
                          <button onClick={() => clearFlag(job)} disabled={publishing === job.id}
                            aria-label={`Clear the flag on “${job.title}”`} title="Clear the flag"
                            className={cn(rowActionClass, 'text-success-ink')}>
                            <CircleCheck className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                        <button onClick={() => toggleFeatured(job)} disabled={toggling === job.id}
                          aria-label={job.featured ? `Unfeature “${job.title}”` : `Feature “${job.title}”`}
                          aria-pressed={job.featured}
                          title={job.featured ? 'Unfeature' : 'Feature'}
                          className={cn(rowActionClass, job.featured && 'text-warning-ink')}>
                          <Star className={cn('h-4 w-4', job.featured && 'fill-warning-ink text-warning-ink')} aria-hidden="true" />
                        </button>
                        <button onClick={() => handleDelete(job.id)} disabled={deleting === job.id}
                          aria-label={`Remove “${job.title}”`} title="Remove"
                          className={rowDangerClass}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </Td>
                  </tr>
                  {open && (
                    <tr className="border-t border-line bg-surface-2/50">
                      <Td colSpan={4} className="max-w-0"><JobDetails job={job} /></Td>
                    </tr>
                  )}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </DataTable>
      </TableCard>
    </Container>
  );
}
