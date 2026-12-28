'use client';
// app/admin/audit/page.tsx
//
// Read-only viewer for the admin_actions audit log. Every admin
// route under /api/admin/* writes to this table on success — this
// page is where staff actually look at the trail.
//
// Filters:
//   * action       — exact match from a dropdown of distinct values
//   * adminEmail   — case-insensitive substring
//   * targetType   — exact match from the allow-listed types
//   * since        — datetime-local input (24h, last 7d, last 30d quick chips)
//
// Layout choice: a single table on desktop, a stack of cards on
// mobile. Metadata is JSON so we just <pre> it inside an expandable
// row — copy-pasting it into a ticket is the dominant workflow.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, RotateCcw, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Container, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, controlClass } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';
import { ChipButton, LoadError, Pager, SearchInput, TableCard, ToolbarSelect, dateTimeOr, relativeOr } from '../_components/admin-ui';

interface Row {
  id:           string;
  admin_id:     string | null;
  admin_email:  string | null;
  action:       string;
  target_type:  string | null;
  target_id:    string | null;
  metadata:     Record<string, unknown> | null;
  created_at:   string;
}

const ACTION_OPTIONS = [
  'company.refresh',
  'company.remove',
  'ats.bulk_import',
  'ingest.run_now',
  'job.create', 'job.update', 'job.delete',
  'source.create', 'source.update', 'source.delete',
  'user.update_plan', 'user.update_role', 'user.update_name',
  'user.suspend', 'user.unsuspend', 'user.reset_password',
  'user.restore_subscription', 'user.delete',
  'ai_provider.update', 'ai_provider.delete',
  'ai.discovery_query',
  'settings.update',
];

const TARGET_OPTIONS = ['user', 'job', 'company', 'source', 'site_settings', 'ai_provider', 'subscription'];

const SINCE_CHIPS: Array<{ label: string; hours: number }> = [
  { label: 'Last 24h', hours: 24 },
  { label: 'Last 7d',  hours: 24 * 7 },
  { label: 'Last 30d', hours: 24 * 30 },
];

function isoSince(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export default function AdminAuditPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Bumped by Retry to re-run the fetch with the same filters.
  const [reloadKey, setReloadKey] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [action,     setAction]     = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [targetType, setTargetType] = useState('');
  const [targetId,   setTargetId]   = useState('');
  const [since,      setSince]      = useState('');
  // Tracks which "since" chip the user picked, so the chip stays
  // highlighted regardless of how long the user has been on the
  // page. Previously derived the active-chip state from comparing
  // `since` to (now - chip.hours), which drifted after 60s and
  // visually un-highlighted the chip while the filter still
  // applied. Decouple the visual state from wall-clock time.
  const [activeSinceChip, setActiveSinceChip] = useState<number | null>(null);
  const [page,       setPage]       = useState(1);

  const qs = useMemo(() => {
    const s = new URLSearchParams();
    if (action)     s.set('action',     action);
    if (adminEmail) s.set('adminEmail', adminEmail);
    if (targetType) s.set('targetType', targetType);
    if (targetId)   s.set('targetId',   targetId);
    if (since)      s.set('since',      since);
    s.set('page',    String(page));
    s.set('perPage', '25');
    return s.toString();
  }, [action, adminEmail, targetType, targetId, since, page]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/audit?${qs}`, { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error ?? `The audit service answered ${res.status}.`);
        if (cancelled) return;
        setRows(Array.isArray(data.rows) ? data.rows : []);
        setTotal(Number(data.total ?? 0));
        setPages(Math.max(1, Number(data.pages ?? 1) || 1));
      } catch (err: any) {
        if (!cancelled) { setRows([]); setTotal(0); setPages(1); setError(err?.message ?? 'Could not load the audit log.'); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [qs, reloadKey]);

  // Resetting any filter snaps back to page 1 so the user doesn't end
  // up on a phantom page-5 of a 1-page filter result.
  useEffect(() => { setPage(1); }, [action, adminEmail, targetType, targetId, since]);

  function resetFilters() {
    setAction(''); setAdminEmail(''); setTargetType(''); setTargetId(''); setSince(''); setActiveSinceChip(null); setPage(1);
  }

  const anyFilter = !!(action || adminEmail || targetType || targetId || since);

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader
        title="Audit log"
        description={error
          ? 'Action counts are unavailable until the log loads.'
          : (
            <span className="tabular">
              {total.toLocaleString()} actions {anyFilter ? 'matching filter' : 'recorded'} ·
              page {page} of {pages}
            </span>
          )}
        actions={anyFilter ? (
          <Button variant="secondary" size="sm" onClick={resetFilters} className="h-11 sm:h-9">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Clear filters
          </Button>
        ) : undefined}
      />

      {/* Filter grid */}
      <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        <Field id="audit-action" label="Action">
          <ToolbarSelect id="audit-action" value={action} onChange={e => setAction(e.target.value)} className="w-full">
            <option value="">All actions</option>
            {ACTION_OPTIONS.map(a => <option key={a} value={a}>{a}</option>)}
          </ToolbarSelect>
        </Field>
        <Field id="audit-admin-email" label="Admin email">
          <SearchInput id="audit-admin-email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)}
            placeholder="substring…" wrapperClassName="w-full" />
        </Field>
        <Field id="audit-target-type" label="Target type">
          <ToolbarSelect id="audit-target-type" value={targetType} onChange={e => setTargetType(e.target.value)} className="w-full">
            <option value="">Any target</option>
            {TARGET_OPTIONS.map(t => <option key={t} value={t}>{t}</option>)}
          </ToolbarSelect>
        </Field>
        <Field id="audit-target-id" label="Target id">
          <input id="audit-target-id" value={targetId} onChange={e => setTargetId(e.target.value)}
            placeholder="exact id…"
            className={cn(controlClass, 'h-11 px-3.5 md:h-10 md:text-sm')} />
        </Field>
      </div>

      {/* Since chips */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Time range">
        <span className="text-[13px] font-medium text-ink-3">Since:</span>
        {SINCE_CHIPS.map(c => {
          const isActive = activeSinceChip === c.hours;
          return (
            <ChipButton key={c.label} active={isActive}
              onClick={() => {
                if (isActive) {
                  setSince(''); setActiveSinceChip(null);
                } else {
                  setSince(isoSince(c.hours)); setActiveSinceChip(c.hours);
                }
              }}>
              {c.label}
            </ChipButton>
          );
        })}
        {since && (
          <Button variant="ghost" size="sm" onClick={() => { setSince(''); setActiveSinceChip(null); }} className="h-11 md:h-9">
            Clear
          </Button>
        )}
      </div>

      {/* Rows */}
      <TableCard
        footer={pages > 1 ? (
          <Pager
            summary={`Page ${page} of ${pages}`}
            onPrev={() => setPage(p => Math.max(1, p - 1))}
            onNext={() => setPage(p => Math.min(pages, p + 1))}
            prevDisabled={page === 1 || loading}
            nextDisabled={page === pages || loading}
          />
        ) : undefined}
      >
        {loading ? (
          <div className="space-y-3 p-4" aria-busy="true">
            {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12" />)}
          </div>
        ) : error ? (
          <div className="p-4">
            <LoadError title="Couldn’t load the audit log" onRetry={() => setReloadKey(k => k + 1)}>
              {error} The list is empty because the request failed, not because nothing was recorded.
            </LoadError>
          </div>
        ) : rows.length === 0 ? (
          <EmptyState compact className="py-10"
            art={<SearchArt className="h-20" />}
            title="No audit actions match these filters."
            actions={anyFilter ? <Button size="sm" variant="secondary" onClick={resetFilters}>Clear filters</Button> : undefined}
          />
        ) : (
          <div className="text-[13px]">
            <div className="hidden grid-cols-12 gap-3 border-b border-line bg-surface-2 px-4 py-2.5 text-xs font-semibold text-ink-3 md:grid" aria-hidden="true">
              <div className="col-span-3">When</div>
              <div className="col-span-3">Admin</div>
              <div className="col-span-3">Action</div>
              <div className="col-span-3">Target</div>
            </div>
            <ul className="divide-y divide-line">
              {rows.map(r => {
                const isOpen = expanded === r.id;
                // Only act on click when there's metadata to expand. The
                // chevron in the right column gets hidden too so the
                // row reads correctly as "no further detail" instead of
                // a broken click target.
                const hasMetadata = !!(r.metadata && Object.keys(r.metadata).length > 0);
                return (
                  <li key={r.id} className={cn('transition-colors', isOpen && 'bg-surface-2/60')}>
                    {/* The toggle sits on this summary only, so clicking or
                        drag-selecting the metadata below (to copy it) never
                        collapses the row. */}
                    <div
                      className={cn(
                        'grid grid-cols-1 items-start gap-1.5 px-4 py-3 transition-colors md:grid-cols-12 md:gap-3',
                        hasMetadata
                          ? 'cursor-pointer hover:bg-surface-2 focus-visible:outline-offset-[-2px]'
                          : 'cursor-default',
                      )}
                      role={hasMetadata ? 'button' : undefined}
                      tabIndex={hasMetadata ? 0 : undefined}
                      aria-expanded={hasMetadata ? isOpen : undefined}
                      aria-controls={hasMetadata && isOpen ? `audit-meta-${r.id}` : undefined}
                      onClick={hasMetadata ? () => setExpanded(isOpen ? null : r.id) : undefined}
                      onKeyDown={hasMetadata ? e => {
                        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setExpanded(isOpen ? null : r.id); }
                      } : undefined}
                    >
                      <div className="md:col-span-3">
                        <div className="font-semibold text-ink">
                          {relativeOr(r.created_at, 'Unknown time')}
                        </div>
                        <div className="mt-0.5 text-xs text-ink-4">
                          {dateTimeOr(r.created_at)}
                        </div>
                      </div>
                      <div className="truncate text-ink-2 md:col-span-3">
                        {r.admin_email ?? <em className="text-ink-4">no email</em>}
                      </div>
                      <div className="md:col-span-3">
                        <span className="break-all font-mono text-[12px] font-semibold text-ink">{r.action}</span>
                      </div>
                      <div className="flex min-w-0 items-center gap-1.5 text-ink-3 md:col-span-3">
                        {r.target_type ? (
                          <>
                            <Badge tone="neutral" size="sm">{r.target_type}</Badge>
                            <span className="truncate font-mono text-[12px]">{r.target_id ?? '—'}</span>
                          </>
                        ) : <em className="text-ink-4">no target</em>}
                        {hasMetadata && (
                          <ChevronDown className={cn('ml-auto h-4 w-4 shrink-0 text-ink-4 transition-transform motion-reduce:transition-none', isOpen && 'rotate-180')} aria-hidden="true" />
                        )}
                      </div>
                    </div>
                    {isOpen && r.metadata && Object.keys(r.metadata).length > 0 && (
                      <pre id={`audit-meta-${r.id}`} className="mx-4 mb-3 max-h-60 overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-line bg-canvas p-3 font-mono text-[12px] text-ink-2">
{JSON.stringify(r.metadata, null, 2)}
                      </pre>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </TableCard>

      <p className="mt-6 text-center">
        <Link href="/admin" className="inline-flex h-11 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink md:h-8">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to admin overview
        </Link>
      </p>
    </Container>
  );
}
