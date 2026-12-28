'use client';
// app/admin/sources/page.tsx — Source management, DB-backed.
//
// Sources live in the `job_sources` table. The daily cron at
// /api/cron/daily reads this list every 06:00 UTC and fetches each
// active row via lib/feed-parser (RSS or JSON auto-detected), inserting
// any returned jobs into the public `jobs` table.
//
// This page swaps the old localStorage store for the DB API. Admin
// changes here actually affect what the cron ingests.
import { useEffect, useRef, useState } from 'react';
import {
  Plus, Trash2, RefreshCw, ExternalLink, Rss,
  Globe, Pause, Play, AlertCircle, Clock, Link2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Container, EmptyState, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { UnlinkedArt } from '@/components/brand/Illustrations';
import { ChipButton, LoadError, SectionCard, dateTimeOr, rowActionClass, rowDangerClass } from '../_components/admin-ui';
import { confirmDialog } from '../_components/confirm';

interface SourceRow {
  id:            string;
  name:          string;
  url:           string;
  method:        string;
  status:        'active' | 'paused' | 'error';
  last_sync_at:  string | null;
  jobs_added:    number;
  // Why the last run failed. The ingest has always written this column; the
  // API just never selected it, so an "Error" row gave the admin a red dot and
  // no way to find out what broke.
  error_message: string | null;
  created_at:    string;
}

const METHOD_META: Record<string, { label: string }> = {
  'rss':           { label: 'RSS' },
  'json-api':      { label: 'JSON' },
  'auto':          { label: 'Auto-detect' },
  'scrape':        { label: 'HTML' },
  'unknown':       { label: 'Unknown' },
};

const PRESETS = [
  { name: 'We Work Remotely', url: 'https://weworkremotely.com/remote-jobs.rss' },
  { name: 'Remotive',         url: 'https://remotive.com/api/remote-jobs' },
  { name: 'Jobicy',           url: 'https://jobicy.com/api/v2/remote-jobs?count=50' },
  { name: 'Remote OK',        url: 'https://remoteok.com/remote-jobs.rss' },
  { name: 'Working Nomads',   url: 'https://www.workingnomads.com/jobs?format=rss' },
  { name: 'YC Hiring',        url: 'https://yc-oss.github.io/api/companies/hiring.json' },
  // WP Job Manager board — jobs live in the plugin's job_feed, not the
  // site's main /feed/. Page URLs from this site also work: the ingest
  // pipeline resolves HTML pages to this feed automatically.
  { name: "Sam's Social Media Club", url: 'https://www.samssocialmediaclub.com/feed/job_feed/?posts_per_page=50' },
];

export default function SourcesPage() {
  const [sources,  setSources]  = useState<SourceRow[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  // Load failures are kept apart from action errors so an empty list after a
  // failed load reads as an error, not as "No sources yet".
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [adding,   setAdding]   = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [ingesting, setIngesting] = useState(false);
  const [ingestResult, setIngestResult] = useState<{
    totalAdded: number;
    results: Record<string, number | string>;
    paused?: string[];
    skipped?: boolean;
    reason?: string;
    // "Run now" also drives the JobSpy top-up and the ATS board sweep. Both
    // came back in the response and were dropped on the floor, so the ~34k ATS
    // postings — the bulk of the catalogue — refreshed with no feedback at all.
    jobspy?: { totalAdded?: number; skipped?: boolean; reason?: string };
    ats?: { boardsRefreshed?: number; added?: number; reactivated?: number; errors?: number; timedOut?: boolean; error?: string };
  } | null>(null);
  const urlRef = useRef<HTMLInputElement>(null);

  async function loadSources() {
    setLoading(true);
    setLoadError(null);
    try {
      const r = await fetch('/api/admin/sources');
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Failed to load sources');
      setSources(j.sources ?? []);
    } catch (err: any) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadSources(); }, []);

  async function handleAdd() {
    const url = urlInput.trim();
    if (!url) return;
    setAdding(true);
    try {
      const r = await fetch('/api/admin/sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, name: nameInput.trim() || undefined, method: 'auto' }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed to add');
      setUrlInput('');
      setNameInput('');
      await loadSources();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  }

  async function handleBulkAdd() {
    const urls = bulkText
      .split(/[\n,\s]+/)
      .map(u => u.trim())
      .filter(u => /^https?:\/\//.test(u));
    if (!urls.length) return;

    setBulkProgress({ done: 0, total: urls.length });
    setError(null);
    // Surface per-URL failures instead of swallowing them — a URL the API
    // rejects (SSRF guard, validation) otherwise just silently never
    // appears in the list and the admin assumes it was added.
    const failed: string[] = [];
    // Cap concurrency so we don't hammer the API or the SSRF guard
    const CONCURRENCY = 4;
    for (let i = 0; i < urls.length; i += CONCURRENCY) {
      const batch = urls.slice(i, i + CONCURRENCY);
      await Promise.all(batch.map(async (url) => {
        try {
          const r = await fetch('/api/admin/sources', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url, method: 'auto' }),
          });
          if (!r.ok) {
            const j = await r.json().catch(() => ({} as { error?: string }));
            failed.push(j.error ? `${url} — ${j.error}` : url);
          }
        } catch {
          failed.push(url);
        }
        setBulkProgress(p => p ? { ...p, done: p.done + 1 } : null);
      }));
    }
    setBulkText('');
    setBulkProgress(null);
    if (failed.length) {
      setError(`Failed to add ${failed.length} of ${urls.length} URL(s): ${failed.slice(0, 3).join('; ')}${failed.length > 3 ? ` and ${failed.length - 3} more` : ''}`);
    }
    await loadSources();
  }

  async function handleTogglePause(source: SourceRow) {
    // 'error' resumes to 'active', it does not pause. The old ternary keyed
    // only off 'paused', so the one action available on a broken source was to
    // pause it — and since the ingest skipped non-active rows, an admin had no
    // way at all to put a recovered source back into the run.
    const next = source.status === 'active' ? 'paused' : 'active';
    try {
      const r = await fetch(`/api/admin/sources/${source.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      // fetch only rejects on a network failure, so without this a 4xx/5xx
      // fell through to loadSources() and the row simply snapped back to its
      // old state with no explanation.
      if (!r.ok) {
        const j = await r.json().catch(() => ({} as { error?: string }));
        throw new Error(j.error || `Failed to ${next === 'active' ? 'resume' : 'pause'} ${source.name}`);
      }
      setError(null);
      await loadSources();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDelete(source: SourceRow) {
    const ok = await confirmDialog({
      title: `Remove source “${source.name}”?`,
      description: 'The daily ingest stops fetching it. Jobs already ingested are kept.',
      confirmLabel: 'Remove source',
    });
    if (ok === null) return;
    try {
      const r = await fetch(`/api/admin/sources/${source.id}`, { method: 'DELETE' });
      if (!r.ok) {
        const j = await r.json().catch(() => ({} as { error?: string }));
        throw new Error(j.error || `Failed to remove ${source.name}`);
      }
      setError(null);
      await loadSources();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleIngestNow() {
    setIngesting(true);
    setIngestResult(null);
    setIngestError(null);
    try {
      const r = await fetch('/api/admin/ingest-now', { method: 'POST' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'failed');
      setIngestResult({
        totalAdded: j.totalAdded ?? 0,
        results:    j.results ?? {},
        paused:     j.paused,
        skipped:    j.skipped,
        reason:     j.reason,
        jobspy:     j.jobspy,
        ats:        j.ats,
      });
      // Refresh the list so last_sync_at / jobs_added are current.
      await loadSources();
    } catch (err: any) {
      // A failed run must not render as "Added 0 new jobs".
      setIngestError(err?.message && err.message !== 'failed' ? err.message : 'The ingest request failed.');
    } finally {
      setIngesting(false);
    }
  }

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader
        title="Job sources"
        description="The daily cron (06:00 UTC) fetches every active source below and inserts returned jobs. Pause to skip a source temporarily; delete to drop it."
      />

      {error && (
        <InlineAlert tone="danger" icon={<AlertCircle />} className="mb-6">
          {error}
        </InlineAlert>
      )}
      {loadError && sources.length > 0 && (
        <LoadError className="mb-6" title="Couldn’t reload sources" onRetry={loadSources} retrying={loading}>
          {loadError}. Showing the last list that loaded.
        </LoadError>
      )}

      {/* Run-now panel */}
      <SectionCard
        title="Run ingest now"
        icon={<RefreshCw />}
        iconTone="primary"
        className="mb-6"
        actions={
          <Button onClick={handleIngestNow} disabled={ingesting} loading={ingesting} className="h-11 sm:h-9 sm:px-4">
            {!ingesting && <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            {ingesting ? 'Running…' : 'Run now'}
          </Button>
        }
      >
        <p className="text-[13px] leading-relaxed text-ink-3">
          Runs the same pipeline the cron runs at 06:00 UTC: hardcoded sources (Remotive, Jobicy, RemoteOK, Arbeitnow, WorkingNomads, Himalayas, Findwork/SerpApi if keyed) + every active row below, plus a short JobSpy top-up and a batch of ATS company boards. JobSpy also runs on its own hourly cron and has its own console under Admin → JobSpy.
        </p>
        {ingestError && (
          <LoadError className="mt-4" title="Ingest failed" onRetry={handleIngestNow} retrying={ingesting}>
            {ingestError} No jobs were reported as added.
          </LoadError>
        )}
        {ingestResult && (
          ingestResult.skipped ? (
            <InlineAlert tone="warning" icon={<Clock />} className="mt-4">
              {ingestResult.reason ?? 'Another ingest is already running. Try again in a few minutes.'}
            </InlineAlert>
          ) : (
            <div className="mt-4 rounded-md border border-line bg-surface-2 p-4 text-[13px]" role="status">
              <p className="mb-2 font-bold text-success-ink">Added {ingestResult.totalAdded} new jobs</p>
              <ul className="space-y-0.5 text-ink-2">
                {Object.entries(ingestResult.results).map(([k, v]) => (
                  <li key={k}><span className="font-semibold">{k}:</span> {String(v)}</li>
                ))}
              </ul>
              {ingestResult.paused && ingestResult.paused.length > 0 && (
                <p className="mt-1 text-ink-3">Paused: {ingestResult.paused.join(', ')}</p>
              )}
              {ingestResult.jobspy && (
                <p className="mt-1 text-ink-2">
                  <span className="font-semibold">JobSpy:</span>{' '}
                  {ingestResult.jobspy.skipped
                    ? (ingestResult.jobspy.reason ?? 'skipped')
                    : `${ingestResult.jobspy.totalAdded ?? 0} added`}
                </p>
              )}
              {ingestResult.ats && (
                ingestResult.ats.error ? (
                  <p className="mt-1 text-danger-ink">
                    <span className="font-semibold">ATS boards:</span> {ingestResult.ats.error}
                  </p>
                ) : (
                  <p className="mt-1 text-ink-2">
                    <span className="font-semibold">ATS boards:</span>{' '}
                    {ingestResult.ats.boardsRefreshed ?? 0} refreshed · {ingestResult.ats.added ?? 0} added ·{' '}
                    {ingestResult.ats.reactivated ?? 0} reactivated
                    {ingestResult.ats.errors ? ` · ${ingestResult.ats.errors} failed` : ''}
                    {ingestResult.ats.timedOut ? ' · budget reached, more next run' : ''}
                  </p>
                )
              )}
            </div>
          )
        )}
      </SectionCard>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <SectionCard title="Add source" icon={<Link2 />}>
          <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_11rem]">
            <Field id="source-url" label="Source URL">
              <Input id="source-url" ref={urlRef} type="url" value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAdd()}
                placeholder="Paste URL — RSS or JSON API" />
            </Field>
            <Field id="source-name" label="Label" optional>
              <Input id="source-name" type="text" value={nameInput}
                onChange={e => setNameInput(e.target.value)}
                placeholder="Label (optional)" />
            </Field>
          </div>
          <Button variant="soft" onClick={handleAdd} disabled={!urlInput.trim() || adding} loading={adding} className="w-full sm:w-auto">
            {!adding && <Plus className="h-4 w-4" aria-hidden="true" />}
            {adding ? 'Adding…' : 'Add'}
          </Button>
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-2 text-xs font-semibold text-ink-3" id="source-presets-label">Quick presets</p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="source-presets-label">
              {PRESETS.map(p => (
                <ChipButton key={p.url} onClick={() => { setUrlInput(p.url); setNameInput(p.name); urlRef.current?.focus(); }}>
                  <Plus className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> {p.name}
                </ChipButton>
              ))}
            </div>
          </div>
        </SectionCard>

        {/* Bulk add */}
        <SectionCard
          title="Bulk add URLs"
          description="Paste many URLs — one per line. Feed URLs (RSS / JSON) work directly; job-board pages are resolved to their feed at ingest time when the page advertises one (incl. WP Job Manager boards)."
          icon={<Globe />}
          actions={bulkProgress ? (
            <span className="text-[13px] font-bold text-primary-ink tabular">{bulkProgress.done} / {bulkProgress.total}</span>
          ) : undefined}
        >
          <Field id="source-bulk" label="URLs">
            <Textarea id="source-bulk" value={bulkText} onChange={e => setBulkText(e.target.value)}
              placeholder={'https://jobs.ashby.com/company-x\nhttps://company.greenhouse.io/boards/\nhttps://weworkremotely.com/remote-jobs.rss\n...'}
              rows={6}
              className="resize-y font-mono md:text-[13px]"
              disabled={bulkProgress !== null} />
          </Field>
          {bulkProgress && (
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
              role="progressbar" aria-label="Adding sources" aria-valuemin={0} aria-valuemax={bulkProgress.total} aria-valuenow={bulkProgress.done}>
              <div className="h-full rounded-full bg-primary transition-all duration-300 motion-reduce:transition-none" style={{ width: `${(bulkProgress.done / Math.max(1, bulkProgress.total)) * 100}%` }} />
            </div>
          )}
          <Button variant="soft" onClick={handleBulkAdd} disabled={!bulkText.trim() || bulkProgress !== null}
            loading={bulkProgress !== null} className="mt-4 w-full sm:w-auto">
            {!bulkProgress && <Globe className="h-4 w-4" aria-hidden="true" />}
            {bulkProgress ? `Adding… ${bulkProgress.done}/${bulkProgress.total}` : 'Add all'}
          </Button>
        </SectionCard>
      </div>

      {/* List */}
      <SectionCard
        title={loading || (loadError && sources.length === 0) ? 'Sources' : `Sources (${sources.length})`}
        icon={<Rss />}
        bodyClassName={!loading && sources.length > 0 ? 'p-0' : undefined}
      >
        {loading ? (
          <div className="space-y-3" aria-busy="true">
            <span className="sr-only">Loading sources…</span>
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-14" />)}
          </div>
        ) : loadError && sources.length === 0 ? (
          <LoadError title="Couldn’t load sources" onRetry={loadSources}>
            {loadError}. The list is empty because the request failed, not because there are no sources.
          </LoadError>
        ) : sources.length === 0 ? (
          <EmptyState compact
            art={<UnlinkedArt className="h-20" />}
            title="No sources yet"
            description="Add a URL above or pick a preset."
          />
        ) : (
          <ul className="divide-y divide-line">
            {sources.map(source => {
              const mm = METHOD_META[source.method] ?? METHOD_META.unknown;
              const isPaused = source.status === 'paused';
              const isError  = source.status === 'error';
              return (
                <li key={source.id} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-2 sm:px-5">
                  <span className={cn('h-2 w-2 shrink-0 rounded-full',
                    isPaused ? 'bg-warning' : isError ? 'bg-danger' : 'bg-success')}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{source.name}</span>
                      <Badge tone="neutral" size="sm">{mm.label}</Badge>
                      {isPaused && <Badge tone="warning" size="sm">Paused</Badge>}
                      {isError && <Badge tone="danger" size="sm">Error</Badge>}
                      {source.jobs_added > 0 && (
                        <Badge tone="success" size="sm" className="tabular">{source.jobs_added} on last run</Badge>
                      )}
                    </div>
                    <p className="truncate text-xs text-ink-4">{source.url}</p>
                    <p className="mt-0.5 text-xs text-ink-4">
                      {dateTimeOr(source.last_sync_at, '') ? `Synced ${dateTimeOr(source.last_sync_at)}` : 'Never synced'}
                    </p>
                    {isError && source.error_message && (
                      <p className="mt-0.5 break-words text-xs text-danger-ink" title={source.error_message}>
                        {source.error_message}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <a href={source.url} target="_blank" rel="noopener noreferrer"
                      className={rowActionClass}
                      title="Open source URL"
                      aria-label={`Open ${source.name} source URL (opens in a new tab)`}>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button type="button" onClick={() => handleTogglePause(source)}
                      className={rowActionClass}
                      aria-label={isPaused || isError ? `Resume ${source.name}` : `Pause ${source.name}`}
                      title={isPaused ? 'Resume' : isError ? 'Retry — clears the error and re-enables this source' : 'Pause'}>
                      {isPaused || isError ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
                    </button>
                    <button type="button" onClick={() => handleDelete(source)}
                      className={rowDangerClass}
                      title="Delete source"
                      aria-label={`Delete source ${source.name}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </Container>
  );
}
