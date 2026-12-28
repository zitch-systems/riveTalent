'use client';
// app/admin/jobspy/page.tsx
// JobSpy console — search LinkedIn / Indeed / ZipRecruiter / Google Jobs
// through the JobSpy API service, list every job it returns, then import the
// ones you want into the public jobs table. The daily cron also ingests
// JobSpy automatically (lib/ingest-pipeline.ts); this page is the on-demand,
// review-before-import surface.
import { useEffect, useRef, useState } from 'react';
import {
  Search, Play, Download, Save, Trash2, Globe, Clock,
  BarChart2, ExternalLink, CheckCircle, AlertCircle, Info, List,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isSafeOpenUrl } from '@/lib/safe-url';
import { Badge, Container, EmptyState, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';
import { ChipButton, InitialTile, SectionCard, Switch, TableCard, ToolbarSelect, rowActionClass, rowDangerClass } from '../_components/admin-ui';

type JobSpyJob = {
  title: string;
  company: string;
  location: string;
  type: string;
  category: string;
  level: string;
  description: string;
  applyUrl: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  remote: boolean;
  source: string;
  site: string;
  sourceUrl: string;
  posted: string;
};

type Result = JobSpyJob & { _id: string; saved?: boolean };

type Config = {
  configured: boolean;
  host: string | null;
  hasKey: boolean;
  sites: string[];
  queries: string[];
};

// Board toggles. Keys are JobSpy site identifiers; Glassdoor is intentionally
// absent (excluded product-wide).
const SITE_OPTIONS: { key: string; label: string }[] = [
  { key: 'indeed',        label: 'Indeed' },
  { key: 'linkedin',      label: 'LinkedIn' },
  { key: 'zip_recruiter', label: 'ZipRecruiter' },
  { key: 'google',        label: 'Google Jobs' },
];

function fmtSalary(j: JobSpyJob): string | null {
  if (!j.salaryMin && !j.salaryMax) return null;
  const cur = j.currency || 'USD';
  const n = (v: number) => v.toLocaleString();
  if (j.salaryMin && j.salaryMax) return `${cur} ${n(j.salaryMin)}–${n(j.salaryMax)}`;
  return `${cur} ${n((j.salaryMin ?? j.salaryMax) as number)}`;
}

export default function JobSpyPage() {
  const [config, setConfig] = useState<Config | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  // The connection check itself failed: we don't know whether JobSpy is set up.
  const [configError, setConfigError] = useState(false);

  // Search form
  const [searchTerm, setSearchTerm] = useState('remote software engineer');
  const [location, setLocation] = useState('');
  const [sites, setSites] = useState<string[]>(['indeed', 'linkedin', 'zip_recruiter', 'google']);
  const [resultsWanted, setResultsWanted] = useState(40);
  const [hoursOld, setHoursOld] = useState(0);
  const [remoteOnly, setRemoteOnly] = useState(true);

  // Results / status
  const [jobs, setJobs] = useState<Result[]>([]);
  const [searching, setSearching] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{ inserted: number; skipped: number } | null>(null);
  const [filterSite, setFilterSite] = useState('');
  const idRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch('/api/admin/jobspy');
        const j = await r.json().catch(() => null);
        if (cancelled) return;
        if (r.ok && j) setConfig(j);
        else setConfigError(true);
      } catch { if (!cancelled) setConfigError(true); }
      finally { if (!cancelled) setConfigLoading(false); }
    })();
    return () => { cancelled = true; };
  }, []);

  function toggleSite(key: string) {
    setSites(prev => prev.includes(key) ? prev.filter(s => s !== key) : [...prev, key]);
  }

  async function runSearch() {
    const term = searchTerm.trim();
    if (!term) { setError('Enter a search term.'); return; }
    setSearching(true);
    setError(null);
    setImportResult(null);
    try {
      const r = await fetch('/api/admin/jobspy/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          searchTerm: term,
          location: location.trim() || undefined,
          sites,
          resultsWanted,
          hoursOld: hoursOld > 0 ? hoursOld : undefined,
          isRemote: remoteOnly,
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
      const rows: Result[] = (j.jobs ?? []).map((job: JobSpyJob) => ({ ...job, _id: `js_${idRef.current++}`, saved: false }));
      setJobs(rows);
      if (rows.length === 0) setError('JobSpy returned no jobs for that search. Try a broader term or more boards.');
    } catch (err: any) {
      setError(err.message);
      setJobs([]);
    } finally {
      setSearching(false);
    }
  }

  async function importAll() {
    const unsaved = jobs.filter(j => !j.saved);
    if (unsaved.length === 0) return;
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const payload = unsaved.map(j => ({
        title: j.title,
        company: j.company,
        logo: j.company[0]?.toUpperCase() ?? '?',
        category: j.category,
        type: j.type,
        level: j.level,
        salaryMin: j.salaryMin ?? undefined,
        salaryMax: j.salaryMax ?? undefined,
        currency: j.currency,
        location: j.location,
        description: j.description,
        applyUrl: j.applyUrl,
        posted: j.posted,
        source: 'jobspy',
        sourceUrl: j.sourceUrl,
        remote: j.remote,
        isNew: true,
      }));

      let inserted = 0, skipped = 0;
      for (let i = 0; i < payload.length; i += 500) {
        const batch = payload.slice(i, i + 500);
        const r = await fetch('/api/ats/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobs: batch }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || `Save failed (HTTP ${r.status})`);
        inserted += data.inserted ?? 0;
        skipped  += data.skipped  ?? 0;
      }
      setImportResult({ inserted, skipped });
      setJobs(prev => prev.map(j => ({ ...j, saved: true })));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setImporting(false);
    }
  }

  function exportCSV() {
    const rows = [
      ['Title', 'Company', 'Location', 'Type', 'Category', 'Level', 'Salary', 'Board', 'Apply URL', 'Posted'],
      ...jobs.map(j => [j.title, j.company, j.location, j.type, j.category, j.level, fmtSalary(j) ?? '', j.site, j.applyUrl, j.posted]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jobspy-${searchTerm.replace(/\s+/g, '-')}.csv`;
    a.click();
  }

  const notConfigured = config !== null && !config.configured;
  const sitesInResults = Array.from(new Set(jobs.map(j => j.site))).sort();
  const filteredJobs = filterSite ? jobs.filter(j => j.site === filterSite) : jobs;
  const unsavedCount = jobs.filter(j => !j.saved).length;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      {/* Header */}
      <PageHeader
        title="JobSpy"
        description={
          <>
            Search LinkedIn, Indeed, ZipRecruiter &amp; Google Jobs, then import into the platform.
            {config?.host && <span className="ml-1">Connected to <span className="font-mono text-[13px] text-ink-2">{config.host}</span>.</span>}
          </>
        }
        actions={
          <>
            {jobs.length > 0 && (
              <>
                <Button variant="secondary" size="sm" onClick={exportCSV} className="h-11 sm:h-9">
                  <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
                </Button>
                <Button variant="soft" size="sm" onClick={importAll} disabled={importing || unsavedCount === 0} loading={importing} className="h-11 sm:h-9">
                  {importing ? 'Importing…' : <><Save className="h-4 w-4" aria-hidden="true" /> Import {unsavedCount} to platform</>}
                </Button>
              </>
            )}
            <Button size="sm" onClick={runSearch} disabled={searching || notConfigured} loading={searching} className="h-11 sm:h-9 sm:px-4">
              {searching ? 'Searching…' : <><Play className="h-4 w-4" aria-hidden="true" /> Search</>}
            </Button>
          </>
        }
      />

      {/* Not-configured hint */}
      {notConfigured && (
        <InlineAlert tone="warning" icon={<AlertCircle />} title="JobSpy isn’t connected yet" className="mb-6">
          Deploy a JobSpy API service (the FastAPI wrapper around <span className="font-mono">python-jobspy</span>),
          then set <span className="font-mono">JOBSPY_API_URL</span> (and optionally <span className="font-mono">JOBSPY_API_KEY</span>) in
          the environment and redeploy. Search and the hourly ingest activate automatically once the URL is set.
        </InlineAlert>
      )}

      {configError && (
        <InlineAlert tone="warning" icon={<AlertCircle />} title="Couldn’t check the JobSpy connection" className="mb-6">
          The configuration check did not answer, so it is unknown whether JobSpy is connected. A search will report
          its own error if the service isn’t reachable. Reload the page to check again.
        </InlineAlert>
      )}

      {/* Error / import banners */}
      {error && (
        <InlineAlert tone="danger" icon={<AlertCircle />} className="mb-4">
          {error}
        </InlineAlert>
      )}
      {importResult && (
        <InlineAlert tone="success" icon={<CheckCircle />} className="mb-4">
          <span className="font-semibold">{importResult.inserted} jobs imported</span>
          {importResult.skipped > 0 && <span> · {importResult.skipped} already in the platform</span>}
        </InlineAlert>
      )}

      {/* Search configuration */}
      <SectionCard title="Search" icon={<Search />} iconTone="primary" className="mb-6">
        <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field id="jobspy-term" label="Search term">
            <Input id="jobspy-term" type="text" value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch()}
              placeholder="e.g. remote product manager" />
          </Field>
          <Field id="jobspy-location" label="Location" optional>
            <Input id="jobspy-location" type="text" value={location}
              onChange={e => setLocation(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch()}
              placeholder="Worldwide" />
          </Field>
        </div>

        {/* Boards */}
        <div className="mb-5">
          <p id="jobspy-boards-label" className="mb-2 text-[13px] font-semibold text-ink-2">Boards</p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="jobspy-boards-label">
            {SITE_OPTIONS.map(s => (
              <ChipButton key={s.key} active={sites.includes(s.key)} onClick={() => toggleSite(s.key)}>
                {s.label}
              </ChipButton>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 items-end gap-5 sm:grid-cols-3">
          {/* Results wanted */}
          <div>
            <label htmlFor="jobspy-results" className="mb-2 flex items-center justify-between text-[13px] font-semibold text-ink-2">
              <span className="flex items-center gap-1.5"><BarChart2 className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> Results / board</span>
              <span className="text-primary-ink tabular">{resultsWanted}</span>
            </label>
            <input id="jobspy-results" type="range" min={10} max={100} step={10}
              value={resultsWanted}
              onChange={e => setResultsWanted(Number(e.target.value))}
              className="h-11 w-full cursor-pointer accent-primary md:h-6" />
          </div>
          {/* Hours old */}
          <div>
            <label htmlFor="jobspy-hours" className="mb-2 flex items-center justify-between text-[13px] font-semibold text-ink-2">
              <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> Posted within</span>
              <span className="text-primary-ink tabular">{hoursOld > 0 ? `${hoursOld}h` : 'any'}</span>
            </label>
            <input id="jobspy-hours" type="range" min={0} max={168} step={12}
              value={hoursOld}
              onChange={e => setHoursOld(Number(e.target.value))}
              aria-valuetext={hoursOld > 0 ? `${hoursOld} hours` : 'any time'}
              className="h-11 w-full cursor-pointer accent-primary md:h-6" />
          </div>
          {/* Remote only */}
          <div className="flex items-center justify-between rounded-md border border-line bg-surface-2 px-3 py-2.5">
            <span id="jobspy-remote-label" className="flex items-center gap-2 text-sm font-semibold text-ink-2">
              <Globe className="h-4 w-4 text-primary-ink" aria-hidden="true" /> Remote only
            </span>
            <Switch checked={remoteOnly} onClick={() => setRemoteOnly(v => !v)} label="Remote only" />
          </div>
        </div>

        <InlineAlert tone="primary" icon={<Info />} className="mt-5">
          Search runs live against the JobSpy service and lists everything it returns — nothing is saved until you
          click <span className="font-semibold">Import to platform</span>. Imported jobs are deduped on their apply URL, so re-importing is safe.
          An hourly cron also ingests JobSpy across a rotating set of queries automatically.
        </InlineAlert>
      </SectionCard>

      {/* Results */}
      {configLoading ? (
        <div className="space-y-2 rounded-lg border border-line bg-surface p-4 shadow-card" aria-busy="true">
          <span className="sr-only">Loading…</span>
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-12" />)}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface shadow-card">
          <EmptyState
            art={<SearchArt className="h-24" />}
            title="No results yet"
            description={notConfigured ? 'Connect JobSpy to start searching.' : 'Run a search to list every job JobSpy finds.'}
          />
        </div>
      ) : (
        <TableCard
          toolbar={
            <>
              <span className="flex items-center gap-1.5 text-sm font-bold text-ink" aria-live="polite">
                <List className="h-4 w-4 text-primary-ink" aria-hidden="true" />
                <span className="tabular">{filteredJobs.length} jobs</span>
                {jobs.length !== filteredJobs.length && <span className="font-normal text-ink-3"> (of {jobs.length})</span>}
              </span>
              {sitesInResults.length > 1 && (
                <ToolbarSelect value={filterSite} onChange={e => setFilterSite(e.target.value)} aria-label="Filter results by board" className="ml-auto">
                  <option value="">All boards</option>
                  {sitesInResults.map(s => (
                    <option key={s} value={s}>{s} ({jobs.filter(j => j.site === s).length})</option>
                  ))}
                </ToolbarSelect>
              )}
            </>
          }
        >
          <ul className="divide-y divide-line">
            {filteredJobs.map(job => {
              const salary = fmtSalary(job);
              return (
                <li key={job._id}
                  className={cn('flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2',
                    job.saved && 'bg-success-soft/40')}>
                  <InitialTile>{job.company[0]?.toUpperCase() ?? '?'}</InitialTile>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{job.title}</p>
                    <p className="truncate text-xs text-ink-4">{job.company} · {job.location}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:hidden">
                      <Badge tone="primary" size="sm">{job.site}</Badge>
                      {salary && <span className="text-xs font-semibold text-ink tabular">{salary}</span>}
                    </div>
                  </div>
                  <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                    <Badge tone="neutral" size="sm" className="capitalize">{job.category}</Badge>
                    <Badge tone="neutral" size="sm" className="capitalize">{job.level}</Badge>
                    <Badge tone="primary" size="sm">{job.site}</Badge>
                    {salary && <span className="ml-1 text-xs font-semibold text-ink tabular">{salary}</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {isSafeOpenUrl(job.applyUrl) && (
                      <a href={job.applyUrl} target="_blank" rel="noopener noreferrer"
                        className={rowActionClass}
                        title="Open job"
                        aria-label={`Open ${job.title} (opens in a new tab)`}>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                    {job.saved
                      ? (
                        <span className="inline-grid h-11 w-11 place-items-center text-success md:h-8 md:w-8" title="Imported">
                          <CheckCircle className="h-4 w-4" aria-hidden="true" />
                          <span className="sr-only">Imported</span>
                        </span>
                      )
                      : <button type="button" onClick={() => setJobs(prev => prev.filter(j => j._id !== job._id))}
                          className={rowDangerClass} title="Discard" aria-label={`Discard ${job.title}`}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </TableCard>
      )}
    </Container>
  );
}
