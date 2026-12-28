'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { Shield, Zap, User, ArrowUpDown, ChevronRight, X, AlertTriangle, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUIStore } from '@/lib/store';
import { Badge, Container, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, Spinner } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import {
  ChipButton, Count, DataTable, LoadError, Pager, SearchInput, TableCard, TableMessageRow, Td, Th, THead, ToolbarSelect,
  checkboxClass, planName, relativeOr, rowClass,
} from '../_components/admin-ui';
import { confirmDialog } from '../_components/confirm';

interface Profile {
  id: string; name: string | null; email: string;
  plan: string; role: string; created_at: string;
  suspended?: boolean | null;
}

type PlanFilter = 'all' | 'free' | 'daily' | 'pro' | 'admin';
type SortBy     = 'newest' | 'oldest' | 'name' | 'plan';

const PAGE_SIZE = 25;

export default function AdminUsersPage() {
  const { toast } = useUIStore();
  const [users,   setUsers]   = useState<Profile[]>([]);
  const [total,   setTotal]   = useState(0);
  const [planTotals, setPlanTotals] = useState({ free: 0, daily: 0, pro: 0, admin: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [q,      setQ]      = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [plan,   setPlan]   = useState<PlanFilter>('all');
  const [sortBy, setSortBy] = useState<SortBy>('newest');
  const [page,   setPage]   = useState(1);

  // Bulk selection — Set so individual row toggles don't re-render the
  // whole table on every check.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<'idle' | 'suspending' | 'unsuspending' | 'setting_plan' | 'deleting'>('idle');
  const selectedCount = selected.size;
  const allOnPageSelected = users.length > 0 && users.every(u => selected.has(u.id));

  function toggleRow(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function togglePageAll() {
    setSelected(prev => {
      const next = new Set(prev);
      const allOn = users.every(u => next.has(u.id));
      for (const u of users) {
        if (allOn) next.delete(u.id);
        else next.add(u.id);
      }
      return next;
    });
  }
  function clearSelection() {
    setSelected(new Set());
  }

  async function runBulk(action: 'suspend' | 'unsuspend' | 'set_plan' | 'delete', extra?: { plan?: string; reason?: string }) {
    if (selectedCount === 0) return;
    const ids = Array.from(selected);
    const n = `${ids.length} user${ids.length === 1 ? '' : 's'}`;
    // Every bulk change is confirmed in an in-app dialog first; the server
    // also guards against the calling admin's own id.
    if (action === 'delete') {
      const ok = await confirmDialog({
        title: `Permanently delete ${n}?`,
        description: 'This removes the accounts with their CVs, photos, applications, saved jobs and subscription records. It can’t be undone.',
        confirmLabel: `Delete ${n}`,
        requireText: 'DELETE',
      });
      if (ok === null) return;
    }
    if (action === 'unsuspend') {
      const ok = await confirmDialog({
        title: `Unsuspend ${n}?`,
        description: 'They regain full access straight away.',
        confirmLabel: 'Unsuspend',
        tone: 'primary',
      });
      if (ok === null) return;
    }
    if (action === 'set_plan' && extra?.plan) {
      const ok = await confirmDialog({
        title: extra.plan === 'free' ? `End paid access for ${n}?` : `Give ${n} ${extra.plan === 'daily' ? 'a Day Pass' : 'a month of Pro'}?`,
        description: extra.plan === 'free'
          ? 'They move to Free now and lose any time they have left. No refund is sent, and admin accounts are skipped.'
          : `This adds ${extra.plan === 'daily' ? '24 hours' : 'a month'} to any paid time they still have. No payment is taken, and admin accounts are skipped.`,
        confirmLabel: 'Change plan',
        tone: 'warning',
      });
      if (ok === null) return;
    }
    if (action === 'suspend' && !extra?.reason) {
      // null = cancelled, don't suspend; '' = confirmed with no reason.
      const reason = await confirmDialog({
        title: `Suspend ${n}?`,
        description: 'Suspended users can still sign in and look around, but they lose paid access and can’t apply, use the AI tools or start a payment until you unsuspend them.',
        confirmLabel: 'Suspend',
        tone: 'warning',
        input: { label: 'Reason', optional: true, placeholder: 'Visible to other admins in the audit log', maxLength: 500 },
      });
      if (reason === null) return;
      extra = { reason };
    }
    setBulkAction(action === 'suspend' ? 'suspending'
      : action === 'unsuspend' ? 'unsuspending'
      : action === 'set_plan'  ? 'setting_plan'
      : 'deleting');
    try {
      const res = await fetch('/api/admin/users/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userIds: ids, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Bulk operation failed');
      // Summarise the outcome — bulk delete returns per-id results.
      if (action === 'delete') {
        toast(`Deleted ${data.succeeded} of ${data.target_count}${data.failed ? ` (${data.failed} failed)` : ''}`, data.failed ? 'error' : 'success', 5000);
      } else if (action === 'set_plan') {
        toast(`Plan updated for ${data.affected} of ${data.target_count}${data.failed ? ` (${data.failed} failed)` : ''}`, data.failed ? 'error' : 'success', 5000);
      } else {
        toast(`${action === 'suspend' ? 'Suspended' : 'Unsuspended'} ${data.affected} of ${data.target_count}`, 'success', 4000);
      }
      clearSelection();
      load();
    } catch (err: any) {
      toast(err?.message ?? 'Bulk operation failed', 'error', 5000);
    } finally {
      setBulkAction('idle');
    }
  }

  // Debounce search so we don't fire a query on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  // Reset to page 1 when any filter changes — otherwise a filter could leave
  // you on page 5 of a 2-page result set and show "no users".
  useEffect(() => { setPage(1); }, [debouncedQ, plan, sortBy]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // Server-side list (service_role behind requireAdmin) so the page works
      // for ANY admin — including hardcoded-email admins whose profiles.role
      // isn't 'admin', who would otherwise be blocked by the profiles RLS
      // policy on a direct browser query. Mirrors /api/admin/stats.
      const params = new URLSearchParams({
        plan, sort: sortBy, page: String(page), pageSize: String(PAGE_SIZE),
      });
      if (debouncedQ) params.set('q', debouncedQ);
      const res  = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? `The users service answered ${res.status}.`);
      setUsers((data.users ?? []) as Profile[]);
      setTotal(data.total ?? 0);
      if (data.planTotals) setPlanTotals(data.planTotals);
    } catch (err: any) {
      // Keep the previous rows, but say the refresh failed.
      setLoadError(err?.message ?? 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, plan, sortBy, page]);

  useEffect(() => { load(); }, [load]);

  // Plan totals (filter-chip counts) come back with the list response from
  // /api/admin/users and are applied in load() above.

  const planTone = (p: string) => ({
    free:  'neutral',
    daily: 'primary',
    pro:   'success',
    admin: 'solid',
  } as const)[p as 'free' | 'daily' | 'pro' | 'admin'] ?? 'neutral';
  // Display-only: plan + suspension badges (shown in the Plan column, or under
  // the name on small screens where that column is hidden).
  const planBadges = (user: Profile) => (
    <>
      <Badge tone={planTone(user.plan)} size="sm">
        {user.plan === 'admin' ? <Shield className="h-3 w-3" aria-hidden="true" /> :
         user.plan !== 'free' ? <Zap className="h-3 w-3" aria-hidden="true" /> :
         <User className="h-3 w-3" aria-hidden="true" />}
        {planName(user.plan)}
      </Badge>
      {user.suspended && (
        <Badge tone="warning" size="sm">Suspended</Badge>
      )}
    </>
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader
        title="Users"
        description={loadError && users.length === 0
          ? 'User counts are unavailable until the list loads.'
          : <span className="tabular">{total.toLocaleString()} total · showing {users.length} on page {page} of {totalPages}</span>}
      />

      {loadError && (
        <LoadError className="mb-4" title="Couldn’t load users" onRetry={load} retrying={loading}>
          {loadError}{users.length > 0 ? ' Showing the last list that loaded.' : ''}
        </LoadError>
      )}

      <TableCard
        toolbar={
          <div className="flex w-full flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name or email…"
                aria-label="Search users by name or email" wrapperClassName="w-full sm:max-w-sm sm:flex-1" />
              <div className="flex items-center gap-2 sm:ml-auto">
                <ArrowUpDown className="h-4 w-4 text-ink-4" aria-hidden="true" />
                <ToolbarSelect value={sortBy} onChange={e => setSortBy(e.target.value as SortBy)} aria-label="Sort users">
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="name">Name A→Z</option>
                  <option value="plan">Plan</option>
                </ToolbarSelect>
              </div>
            </div>

            {/* Filter chips — clickable to filter, with live counts */}
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Filter by plan">
              {([
                { id: 'all',   label: 'All',      count: planTotals.free + planTotals.daily + planTotals.pro + planTotals.admin },
                { id: 'free',  label: 'Free',     count: planTotals.free  },
                { id: 'daily', label: 'Day Pass', count: planTotals.daily },
                { id: 'pro',   label: 'Pro',      count: planTotals.pro   },
                { id: 'admin', label: 'Admin',    count: planTotals.admin },
              ] as const).map(chip => (
                <ChipButton key={chip.id} onClick={() => setPlan(chip.id as PlanFilter)} active={plan === chip.id}>
                  {chip.label}
                  <Count active={plan === chip.id}>{chip.count}</Count>
                </ChipButton>
              ))}
            </div>

            {/* Bulk action toolbar — appears whenever ≥1 row is checked */}
            {selectedCount > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-primary/25 bg-primary-soft px-3 py-2">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-primary-soft-ink">
                  <span className="grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-xs text-white tabular">{selectedCount}</span>
                  selected
                </span>
                <Button variant="ghost" size="sm" onClick={clearSelection} className="h-11 px-2.5 md:h-9">
                  <X className="h-4 w-4" aria-hidden="true" /> Clear
                </Button>
                <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
                  <Button variant="secondary" size="sm" onClick={() => runBulk('suspend')} disabled={bulkAction !== 'idle'}
                    loading={bulkAction === 'suspending'} className="h-11 md:h-9">
                    {bulkAction !== 'suspending' && <AlertTriangle className="h-4 w-4 text-warning-ink" aria-hidden="true" />}
                    Suspend
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => runBulk('unsuspend')} disabled={bulkAction !== 'idle'}
                    loading={bulkAction === 'unsuspending'} className="h-11 md:h-9">
                    Unsuspend
                  </Button>
                  <div className="flex items-center gap-1.5">
                    <ToolbarSelect id="bulk-plan"
                      aria-label="Set plan for selected users"
                      disabled={bulkAction !== 'idle'}
                      onChange={e => { if (e.target.value) { runBulk('set_plan', { plan: e.target.value }); e.target.value = ''; } }}
                      defaultValue="" className="md:h-9">
                      <option value="" disabled>Set plan…</option>
                      <option value="free">Free (ends paid access)</option>
                      <option value="daily">Day Pass (24 hours)</option>
                      <option value="pro">Pro (1 month)</option>
                    </ToolbarSelect>
                    {bulkAction === 'setting_plan' && <Spinner className="text-ink-4" />}
                  </div>
                  <Button variant="danger" size="sm" onClick={() => runBulk('delete')} disabled={bulkAction !== 'idle'}
                    loading={bulkAction === 'deleting'} className="h-11 md:h-9">
                    {bulkAction !== 'deleting' && <Trash2 className="h-4 w-4" aria-hidden="true" />}
                    Delete
                  </Button>
                </div>
              </div>
            )}
          </div>
        }
        footer={totalPages > 1 ? (
          <Pager
            summary={<>Page {page} of {totalPages}</>}
            onPrev={() => setPage(p => Math.max(1, p - 1))} prevDisabled={page === 1 || loading}
            onNext={() => setPage(p => Math.min(totalPages, p + 1))} nextDisabled={page === totalPages || loading}
          />
        ) : undefined}
      >
        <DataTable caption="Users">
          <THead>
            <tr>
              <Th className="w-12 pr-0">
                <label className="-m-3 grid h-11 w-11 cursor-pointer place-items-center md:m-0 md:h-auto md:w-auto md:place-items-start">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={allOnPageSelected}
                    onChange={togglePageAll}
                    className={checkboxClass}
                  />
                </label>
              </Th>
              <Th>User</Th>
              <Th className="hidden sm:table-cell">Plan</Th>
              <Th className="hidden sm:table-cell">Joined</Th>
              <Th className="text-right"><span className="sr-only">Actions</span></Th>
            </tr>
          </THead>
          <tbody>
            {loading ? (
              [1, 2, 3, 4, 5].map(i => (
                <tr key={i} className={rowClass}>
                  <Td colSpan={5}><Skeleton className="h-10" /></Td>
                </tr>
              ))
            ) : users.length === 0 && loadError ? (
              <TableMessageRow colSpan={5}>
                <p className="py-6 text-center text-sm text-ink-3">No users to show because the list failed to load.</p>
              </TableMessageRow>
            ) : users.length === 0 ? (
              <TableMessageRow colSpan={5}>
                <EmptyState compact
                  art={<SearchArt className="h-20" />}
                  title="No users match these filters"
                  description="Try another name or email, or switch the plan filter back to All."
                  actions={(q || plan !== 'all')
                    ? <Button size="sm" variant="secondary" onClick={() => { setQ(''); setPlan('all'); }}>Show all users</Button>
                    : undefined}
                />
              </TableMessageRow>
            ) : (
              users.map(user => (
                <tr key={user.id}
                  className={cn(rowClass, selected.has(user.id) && 'bg-primary-soft/60 hover:bg-primary-soft')}>
                  <Td className="w-12 pr-0">
                    <label className="-m-3 grid h-11 w-11 cursor-pointer place-items-center md:m-0 md:h-auto md:w-auto md:place-items-start">
                      <input
                        type="checkbox"
                        aria-label={`Select ${user.email}`}
                        checked={selected.has(user.id)}
                        onChange={() => toggleRow(user.id)}
                        className={checkboxClass}
                      />
                    </label>
                  </Td>
                  <Td className="w-full max-w-0">
                    <Link href={`/admin/users/${user.id}`} className="group flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-ink" aria-hidden="true">
                        {(user.name?.[0] ?? user.email?.[0] ?? '?').toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-ink group-hover:text-primary-ink">
                          {user.name || '—'}
                        </span>
                        <span className="block truncate text-xs text-ink-4">
                          {user.email}
                          <span className="sm:hidden"> · {relativeOr(user.created_at, '—')}</span>
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-1 sm:hidden">
                          {planBadges(user)}
                        </span>
                      </span>
                    </Link>
                  </Td>
                  <Td className="hidden sm:table-cell">
                    <div className="flex flex-wrap items-center gap-1">
                      {planBadges(user)}
                    </div>
                  </Td>
                  <Td className="hidden whitespace-nowrap text-ink-3 sm:table-cell">
                    {relativeOr(user.created_at, '—')}
                  </Td>
                  <Td className="py-2 text-right">
                    <Link href={`/admin/users/${user.id}`} aria-label={`View ${user.email}`}
                      className="inline-flex h-11 items-center gap-1 rounded-md px-2.5 text-[13px] font-semibold text-primary-ink transition-colors hover:bg-primary-soft md:h-8">
                      <span className="hidden sm:inline">View</span> <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </DataTable>
      </TableCard>
    </Container>
  );
}
