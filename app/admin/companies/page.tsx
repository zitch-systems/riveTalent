'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  RefreshCw, ExternalLink, Info, Trash2, CloudUpload,
} from 'lucide-react';
import { useUIStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Badge, Container, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import {
  ChipButton, Count, DataTable, LoadError, SearchInput, TableCard, TableMessageRow, Td, Th, THead, ToolbarSelect,
  relativeOr, rowActionClass, rowClass, rowDangerClass,
} from '../_components/admin-ui';
import { confirmDialog } from '../_components/confirm';

interface CompanyRow {
  company: string;
  platform: string;
  slug: string;
  source: string;
  source_url: string | null;
  apply_url_sample: string | null;
  active_count: number;
  inactive_count: number;
  last_updated: string | null;
}

type SortBy = 'vacancies' | 'name' | 'last_updated';

export default function AdminCompaniesPage() {
  const { toast } = useUIStore();
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [total,     setTotal]     = useState(0);
  const [loading,   setLoading]   = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [q,         setQ]         = useState('');
  const [platform,  setPlatform]  = useState<string>('all');
  const [sortBy,    setSortBy]    = useState<SortBy>('vacancies');
  // Track per-company refresh state — multiple can be in flight at once.
  const [refreshing, setRefreshing] = useState<Set<string>>(new Set());
  const [bulkRefreshing, setBulkRefreshing] = useState(false);
  const [removing, setRemoving]     = useState<string | null>(null);

  // The server searches every company; only the newest request may fill the table.
  const latest = useRef(0);
  const search = q.trim();
  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    setLoadError(null);
    try {
      // cache: 'no-store' so the page doesn't serve a stale (e.g. 0
      // companies, pre-deploy) response right after a bulk import.
      const res = await fetch(`/api/admin/companies?${new URLSearchParams({ q: search })}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (request !== latest.current) return;
      if (!res.ok) throw new Error(data.error ?? 'Failed to load companies');
      setCompanies(data.companies ?? []);
      setTotal(data.total ?? 0);
    } catch (err: any) {
      // Keep any rows already on screen; an empty table plus an error must
      // not read as "no companies yet".
      if (request === latest.current) setLoadError(err?.message ?? 'Failed to load companies');
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [search]);

  // Each search reads the whole jobs table, so wait until the typing stops.
  useEffect(() => {
    const timer = setTimeout(load, search ? 500 : 0);
    return () => clearTimeout(timer);
  }, [load, search]);

  async function refreshOne(row: CompanyRow, restore = false): Promise<{ added: number; removed: number; reactivated: number } | null> {
    setRefreshing(prev => new Set(prev).add(row.company));
    try {
      const res = await fetch('/api/admin/companies/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company:          row.company,
          platform:         row.platform,
          slug:             row.slug,
          apply_url_sample: row.apply_url_sample,
          restore,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(`${row.company}: ${data.error ?? 'refresh failed'}`, 'error', 5000);
        return null;
      }
      // Patch the local row optimistically — saves a full reload after each refresh.
      setCompanies(prev => prev.map(c => c.company === row.company ? {
        ...c,
        active_count:  c.active_count + (data.added ?? 0) + (data.reactivated ?? 0) - (data.removed ?? 0),
        inactive_count: c.inactive_count + (data.removed ?? 0) - (data.reactivated ?? 0),
        last_updated:  new Date().toISOString(),
      } : c));
      return { added: data.added ?? 0, removed: data.removed ?? 0, reactivated: data.reactivated ?? 0 };
    } catch (err: any) {
      toast(`${row.company}: ${err.message ?? 'refresh failed'}`, 'error');
      return null;
    } finally {
      setRefreshing(prev => {
        const next = new Set(prev); next.delete(row.company); return next;
      });
    }
  }

  async function handleRefreshOne(row: CompanyRow) {
    const res = await refreshOne(row, true);
    if (res) {
      toast(`${row.company}: +${res.added} new, ${res.removed} expired${res.reactivated ? `, ${res.reactivated} reactivated` : ''}`, 'success', 4500);
    }
  }

  async function handleRemove(row: CompanyRow) {
    const ok = await confirmDialog({
      title: `Remove ${row.company} from the live job list?`,
      description: <>This hides {row.active_count} active job{row.active_count === 1 ? '' : 's'}. They stay in the database
        for members’ application history, but won’t show in public search until you refresh the company.</>,
      confirmLabel: 'Remove jobs',
    });
    if (ok === null) return;
    setRemoving(row.company);
    try {
      const res = await fetch('/api/admin/companies/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company: row.company }),
      });
      const data = await res.json();
      if (!res.ok) { toast(data.error ?? 'Remove failed', 'error'); return; }
      // Optimistic local update — move all active rows to inactive count.
      setCompanies(prev => prev.map(c => c.company === row.company ? {
        ...c,
        inactive_count: c.inactive_count + c.active_count,
        active_count:   0,
        last_updated:   new Date().toISOString(),
      } : c));
      toast(`${row.company}: removed ${data.removed} job(s)`, 'success', 4500);
    } catch (err: any) {
      toast(err.message ?? 'Remove failed', 'error');
    } finally {
      setRemoving(null);
    }
  }

  async function handleRefreshAll() {
    const eligible = filtered.filter(c => c.platform !== 'unknown' && c.platform !== 'manual' && c.slug);
    if (eligible.length === 0) {
      toast('No refreshable companies in the current view', 'info');
      return;
    }
    const ok = await confirmDialog({
      title: `Refresh ${eligible.length} ${eligible.length === 1 ? 'company' : 'companies'}?`,
      description: 'Each company’s ATS is re-scraped, three at a time. New roles are added and removed roles are marked closed. This can take a minute.',
      confirmLabel: 'Refresh',
      tone: 'primary',
    });
    if (ok === null) return;

    setBulkRefreshing(true);
    let totals = { added: 0, removed: 0, reactivated: 0, ok: 0, fail: 0 };
    // 3 at a time to avoid hammering any one ATS or eating Vercel function time.
    const CONCURRENCY = 3;
    for (let i = 0; i < eligible.length; i += CONCURRENCY) {
      const batch = eligible.slice(i, i + CONCURRENCY);
      const results = await Promise.all(batch.map(row => refreshOne(row)));
      for (const r of results) {
        if (r) {
          totals.ok++;
          totals.added += r.added;
          totals.removed += r.removed;
          totals.reactivated += r.reactivated;
        } else {
          totals.fail++;
        }
      }
    }
    setBulkRefreshing(false);
    toast(
      `Bulk refresh: +${totals.added} new · ${totals.removed} expired${totals.reactivated ? ` · ${totals.reactivated} reactivated` : ''} · ${totals.fail} failed`,
      totals.fail > 0 ? 'info' : 'success',
      6000,
    );
  }

  // ── Filter chips: distinct platforms with counts ───────────────────────
  const platformCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of companies) m[c.platform] = (m[c.platform] ?? 0) + 1;
    return m;
  }, [companies]);

  const filtered = useMemo(() => {
    let list = companies;
    if (platform !== 'all') list = list.filter(c => c.platform === platform);
    const sorted = [...list];
    if (sortBy === 'vacancies') sorted.sort((a, b) => b.active_count - a.active_count);
    else if (sortBy === 'name') sorted.sort((a, b) => a.company.localeCompare(b.company));
    else sorted.sort((a, b) => (b.last_updated ?? '').localeCompare(a.last_updated ?? ''));
    return sorted;
  }, [companies, platform, sortBy]);

  const totalVacancies = companies.reduce((s, c) => s + c.active_count, 0);
  const partial = companies.length < total;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      {/* Header */}
      <PageHeader
        title="Scraped companies"
        description={loadError && companies.length === 0
          ? 'Company counts are unavailable until the list loads.'
          : <span className="tabular">
              {total.toLocaleString()} {search ? 'matching ' : ''}{total === 1 ? 'company' : 'companies'}
              {partial
                ? `. Showing the ${companies.length.toLocaleString()} with the most open jobs; search to find any other.`
                : ` · ${totalVacancies.toLocaleString()} active vacancies`}
            </span>}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={load} disabled={loading || bulkRefreshing} className="h-11 sm:h-9">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" /> Reload
            </Button>
            <Button size="sm" onClick={handleRefreshAll} disabled={loading || bulkRefreshing || companies.length === 0} className="h-11 sm:h-9">
              <RefreshCw className={cn('h-4 w-4', bulkRefreshing && 'animate-spin')} aria-hidden="true" />
              {bulkRefreshing ? 'Refreshing…' : 'Refresh visible'}
            </Button>
          </>
        }
      />

      {loadError && companies.length > 0 && (
        <LoadError className="mb-4" title="Couldn’t reload companies" onRetry={load} retrying={loading}>
          {loadError}. Showing the last list that loaded.
        </LoadError>
      )}

      <TableCard
        toolbar={
          <div className="flex w-full flex-col gap-3">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search all companies by name…"
                aria-label="Search all companies by name" wrapperClassName="w-full sm:w-72" />
              <ToolbarSelect value={sortBy} onChange={e => setSortBy(e.target.value as SortBy)} aria-label="Sort companies"
                className="w-full sm:ml-auto sm:w-auto">
                <option value="vacancies">Most vacancies</option>
                <option value="name">Name A→Z</option>
                <option value="last_updated">Recently updated</option>
              </ToolbarSelect>
            </div>

            {/* Platform chips */}
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Filter by platform">
              <ChipButton active={platform === 'all'} onClick={() => setPlatform('all')}>
                All <Count active={platform === 'all'}>{companies.length}</Count>
              </ChipButton>
              {Object.entries(platformCounts).sort((a, b) => b[1] - a[1]).map(([p, count]) => (
                <ChipButton key={p} active={platform === p} onClick={() => setPlatform(p)} className="capitalize">
                  {p} <Count active={platform === p}>{count}</Count>
                </ChipButton>
              ))}
            </div>
          </div>
        }
        footer={
          /* Footer hint */
          <p className="flex items-start gap-2 border-t border-line bg-surface-2/50 px-4 py-3 text-xs text-ink-3">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Refresh re-scrapes the company&rsquo;s ATS. New roles get inserted, removed roles are marked closed (kept in DB so user application history stays intact).
          </p>
        }
      >
        <DataTable caption="Scraped companies">
          <THead>
            <tr>
              <Th>Company</Th>
              <Th className="hidden sm:table-cell">Platform</Th>
              <Th numeric>Active</Th>
              <Th className="hidden md:table-cell">Last sync</Th>
              <Th className="text-right"><span className="sr-only">Actions</span></Th>
            </tr>
          </THead>
          <tbody>
            {loading ? (
              [1,2,3,4,5].map(i => (
                <tr key={i} className={rowClass}>
                  <Td colSpan={5}><Skeleton className="h-10" /></Td>
                </tr>
              ))
            ) : loadError && companies.length === 0 ? (
              <TableMessageRow colSpan={5}>
                <LoadError className="my-2" title="Couldn’t load companies" onRetry={load}>
                  {loadError}. The list is empty because the request failed, not because there are no companies.
                </LoadError>
              </TableMessageRow>
            ) : filtered.length === 0 ? (
              <TableMessageRow colSpan={5}>
                <EmptyState compact
                  art={<SearchArt className="h-20" />}
                  title={companies.length === 0 && !search
                    ? 'No scraped companies yet. Run a bulk import from /admin/company-import.'
                    : 'No companies match these filters.'}
                  actions={companies.length === 0 && !search ? (
                    <Link href="/admin/company-import" className={buttonVariants({ size: 'sm' })}>
                      <CloudUpload className="h-4 w-4" aria-hidden="true" /> Open bulk import
                    </Link>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => { setQ(''); setPlatform('all'); }}>Clear filters</Button>
                  )}
                />
              </TableMessageRow>
            ) : (
              filtered.map(row => {
                const isRefreshing = refreshing.has(row.company);
                const isManual     = row.platform === 'manual';
                const isUnknown    = row.platform === 'unknown' || !row.slug;
                return (
                  <tr key={row.company} className={rowClass}>
                    <Td className="w-full max-w-0">
                      <p className="truncate font-semibold text-ink">{row.company}</p>
                      {row.slug && <p className="truncate font-mono text-xs text-ink-4">{row.slug}</p>}
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-4 sm:hidden">
                        <Badge tone="neutral" size="sm" className="capitalize">{row.platform}</Badge>
                        <span>{relativeOr(row.last_updated)}</span>
                      </p>
                    </Td>
                    <Td className="hidden sm:table-cell">
                      <Badge tone="neutral" size="sm" className="capitalize">{row.platform}</Badge>
                    </Td>
                    <Td numeric>
                      <span className="font-bold text-ink">{row.active_count}</span>
                      {row.inactive_count > 0 && (
                        <span className="block text-xs font-normal text-ink-4">{row.inactive_count} closed</span>
                      )}
                    </Td>
                    <Td className="hidden whitespace-nowrap text-ink-3 md:table-cell">
                      {relativeOr(row.last_updated)}
                    </Td>
                    <Td>
                      <div className="flex items-center justify-end gap-1">
                        {row.apply_url_sample && (
                          <a href={row.apply_url_sample} target="_blank" rel="noopener noreferrer"
                            className={rowActionClass}
                            title="Open a sample job"
                            aria-label={`Open a sample ${row.company} job (opens in a new tab)`}>
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          </a>
                        )}
                        <Button
                          variant="soft" size="sm"
                          onClick={() => handleRefreshOne(row)}
                          disabled={isRefreshing || isManual || isUnknown || bulkRefreshing || removing === row.company}
                          title={
                            isManual  ? 'Manually posted — no source to refresh' :
                            isUnknown ? 'No detected ATS — open a sample apply URL to see why' :
                                        'Re-scrape this company and reconcile vacancies'
                          }
                          aria-label={`Refresh ${row.company}`}
                          className="h-11 px-3 md:h-8">
                          {isRefreshing
                            ? <><Spinner className="h-3.5 w-3.5" /> …</>
                            : <><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> <span className="hidden lg:inline">Refresh</span></>}
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleRemove(row)}
                          disabled={removing === row.company || isRefreshing || bulkRefreshing || row.active_count === 0}
                          title={row.active_count === 0
                            ? 'No active jobs to remove'
                            : 'Soft-delete all active jobs for this company (preserves user history)'}
                          aria-label={`Remove ${row.company} from the live job list`}
                          className={rowDangerClass}
                        >
                          {removing === row.company
                            ? <Spinner className="h-4 w-4" />
                            : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                        </button>
                      </div>
                    </Td>
                  </tr>
                );
              })
            )}
          </tbody>
        </DataTable>
      </TableCard>
    </Container>
  );
}
