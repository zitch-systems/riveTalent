'use client';
// app/admin/vc-boards/page.tsx — VC board directory (Consider removed)
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ExternalLink, CheckCircle2, Zap, ChevronDown, MapPin, Target, Briefcase, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { VC_BOARDS, PLATFORM_META, TOTAL_APPROX_JOBS, type IngestionStatus } from '@/lib/vc-boards';
import { Badge, Container, EmptyState, InlineAlert, PageHeader } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import { SearchInput, StatTile, ToolbarSelect } from '../_components/admin-ui';

// Display tones for ingestion status (labels mirror INGESTION_STATUS_META, without emoji).
const STATUS_DISPLAY: Record<IngestionStatus, { label: string; tone: 'success' | 'warning' | 'primary'; dot: string }> = {
  'free-api':   { label: 'Free API',   tone: 'success', dot: 'bg-success' },
  'key-needed': { label: 'Key needed', tone: 'warning', dot: 'bg-warning' },
  'js-only':    { label: 'JS only',    tone: 'warning', dot: 'bg-warning' },
  'rss':        { label: 'RSS feed',   tone: 'primary', dot: 'bg-primary' },
};

export default function VCBoardsPage() {
  const [q, setQ] = useState('');
  const [filterStatus, setFilterStatus] = useState<IngestionStatus | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = VC_BOARDS.filter(b => {
    const matchQ = !q || b.name.toLowerCase().includes(q.toLowerCase()) || b.focus?.toLowerCase().includes(q.toLowerCase());
    const matchStatus = filterStatus === 'all' || b.ingestionStatus === filterStatus;
    return matchQ && matchStatus;
  });

  const stats = {
    total: VC_BOARDS.length,
    freeApi: VC_BOARDS.filter(b => b.ingestionStatus === 'free-api').length,
    jsOnly: VC_BOARDS.filter(b => b.ingestionStatus === 'js-only').length,
    totalJobs: TOTAL_APPROX_JOBS,
  };

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader title="VC job board directory" description="VC portfolio job boards with platform detection and ingestion status.">
        <div className="mt-3">
          <Badge tone="primary" className="tabular">
            {stats.total} boards · ~{(stats.totalJobs / 1000).toFixed(0)}k jobs (est.)
          </Badge>
        </div>
      </PageHeader>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        <StatTile label="Free API" value={stats.freeApi} icon={<CheckCircle2 />} tone="success"
          onClick={() => setFilterStatus('free-api')} active={filterStatus === 'free-api'} />
        <StatTile label="JS only" value={stats.jsOnly} icon={<Zap />} tone="warning"
          onClick={() => setFilterStatus('js-only')} active={filterStatus === 'js-only'} />
        <StatTile label="Listed jobs (est.)" value={`~${(stats.totalJobs/1000).toFixed(0)}k`} icon={<Briefcase />} tone="primary"
          hint="Hand-entered estimates, not a live count" className="col-span-2 md:col-span-1" />
      </div>

      <InlineAlert tone="primary" icon={<Zap />} className="mb-6">
        Most VC portfolio boards (HV Capital, Insight Partners, Antler, EQT, etc.) use <strong>Getro</strong> — a JS-rendered paid platform.{' '}
        Add individual portfolio company Greenhouse/Lever/Ashby URLs via <Link href="/admin/sources" className="font-semibold underline underline-offset-2">Sources</Link> or use <Link href="/admin/company-import" className="font-semibold underline underline-offset-2">Bulk Import</Link>.
      </InlineAlert>

      <div className="mb-3 flex flex-col gap-3 sm:flex-row">
        <SearchInput type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="Search boards…"
          aria-label="Search boards by name or focus" wrapperClassName="flex-1" />
        <ToolbarSelect value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)} aria-label="Filter by ingestion status" className="w-full sm:w-44">
          <option value="all">All boards</option>
          <option value="free-api">Free API</option>
          <option value="js-only">JS only</option>
        </ToolbarSelect>
      </div>

      <p className="mb-3 text-[13px] text-ink-3 tabular" aria-live="polite">{filtered.length} of {VC_BOARDS.length} boards</p>

      {filtered.length === 0 && (
        <div className="rounded-lg border border-line bg-surface shadow-card">
          <EmptyState compact art={<SearchArt className="h-20" />} title="No boards match these filters."
            actions={<Button size="sm" variant="secondary" onClick={() => { setQ(''); setFilterStatus('all'); }}>Show all boards</Button>} />
        </div>
      )}

      <ul className="space-y-2">
        {filtered.map(board => {
          const pm = PLATFORM_META[board.platform];
          const im = STATUS_DISPLAY[board.ingestionStatus];
          const isExpanded = expandedId === board.id;
          return (
            <li key={board.id} className="overflow-hidden rounded-lg border border-line bg-surface shadow-card">
              {/* The row is not a click target itself: the details button's hit
                  area is stretched over it (after:inset-0) and the board link
                  sits above that, so no control is nested inside another. */}
              <div className="relative flex items-center gap-3 p-4 transition-colors hover:bg-surface-2">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', im?.dot ?? 'bg-ink-4/50')} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{board.name}</span>
                    {pm && <Badge tone="neutral" size="sm">{pm.label}</Badge>}
                    {im && <Badge tone={im.tone} size="sm">{im.label}</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-4">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" /> {board.hq}</span>
                    {board.focus && <span className="inline-flex items-center gap-1"><Target className="h-3 w-3" aria-hidden="true" /> {board.focus}</span>}
                    {board.approxJobs && <span className="tabular">~{(board.approxJobs / 1000).toFixed(1)}k jobs</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <a href={board.url} target="_blank" rel="noopener noreferrer"
                    className="relative z-10 inline-grid h-11 w-11 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink md:h-8 md:w-8"
                    aria-label={`Open ${board.name} job board (opens in a new tab)`}>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <button type="button" onClick={() => setExpandedId(isExpanded ? null : board.id)}
                    aria-expanded={isExpanded}
                    aria-controls={isExpanded ? `vc-board-${board.id}` : undefined}
                    aria-label={`${isExpanded ? 'Hide' : 'Show'} details for ${board.name}`}
                    className="inline-grid h-11 w-11 place-items-center rounded-md text-ink-4 transition-colors after:absolute after:inset-0 hover:bg-surface-2 hover:text-ink md:h-8 md:w-8">
                    <ChevronDown className={cn('h-4 w-4 transition-transform motion-reduce:transition-none', !isExpanded && '-rotate-90')} aria-hidden="true" />
                  </button>
                </div>
              </div>
              {isExpanded && (
                <div id={`vc-board-${board.id}`} className="animate-fade-in border-t border-line bg-surface-2 px-4 py-4 text-[13px] motion-reduce:animate-none">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-2 text-xs font-semibold text-ink-3">Platform</p>
                      <div className="space-y-1 text-ink-2">
                        <div>{pm?.label} — {pm?.apiNote}</div>
                        {board.apiEndpoint && <div className="mt-1 break-all rounded-sm border border-line bg-surface px-2 py-1 font-mono text-xs">{board.apiEndpoint}</div>}
                        {board.notes && <div className="mt-1 text-ink-3">{board.notes}</div>}
                      </div>
                    </div>
                    <div>
                      <p className="mb-2 text-xs font-semibold text-ink-3">Ingestion strategy</p>
                      <div className="text-ink-2">
                        {board.ingestionStatus === 'free-api' && (
                          <div className="space-y-1">
                            <div className="inline-flex items-start gap-1.5 text-success-ink">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> Free public API — no key needed.
                            </div>
                            <div className="text-ink-3">
                              There is no one-click import from this page. Add the feed in{' '}
                              <Link href="/admin/sources" className="font-semibold text-primary-ink underline underline-offset-2">Sources</Link>
                              {board.platform === 'yc' && <> (use the <span className="font-semibold">YC Hiring</span> preset)</>}
                              {' '}and the daily ingest picks it up, or press Run now there.
                            </div>
                          </div>
                        )}
                        {board.ingestionStatus === 'js-only' && (
                          <div className="space-y-1">
                            <div className="inline-flex items-start gap-1.5 text-warning-ink">
                              <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" /> JS-rendered — no free API available.
                            </div>
                            <div className="text-ink-3">Add individual portfolio company Greenhouse/Lever/Ashby URLs via Bulk Import.</div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a href={board.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'h-11 md:h-9' })}>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" /> Visit board
                    </a>
                    {board.ingestionStatus === 'free-api' && (
                      <Link href="/admin/sources" className={buttonVariants({ variant: 'soft', size: 'sm', className: 'h-11 md:h-9' })}>
                        Add in Sources <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    )}
                    <Link href="/admin/company-import" className={buttonVariants({ variant: 'soft', size: 'sm', className: 'h-11 md:h-9' })}>
                      Bulk Import <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <section className="mt-8 rounded-lg border border-line bg-surface p-5 shadow-card" aria-labelledby="vc-ingestion-summary">
        <h2 id="vc-ingestion-summary" className="mb-3 text-[15px] font-bold text-ink">Ingestion summary</h2>
        <div className="grid grid-cols-1 gap-4 text-[13px] sm:grid-cols-2">
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 font-semibold text-success-ink"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Works now (free)</p>
            <p className="text-ink-3">YC / Work at a Startup, through the free yc-oss.github.io API. Add it as a source (YC Hiring preset) in <Link href="/admin/sources" className="font-semibold text-primary-ink underline underline-offset-2">Sources</Link>.</p>
          </div>
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 font-semibold text-warning-ink"><Zap className="h-4 w-4" aria-hidden="true" /> Use Bulk Import instead</p>
            <p className="text-ink-3">HV Capital, Insight Partners, Antler, Atomico, EQT + others on Getro. Add individual Greenhouse/Lever URLs via Bulk Import.</p>
          </div>
        </div>
      </section>
    </Container>
  );
}
