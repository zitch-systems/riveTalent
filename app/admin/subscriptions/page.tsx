'use client';
import { useCallback, useEffect, useState } from 'react';
import { Wallet, TrendingUp, Calendar, Layers } from 'lucide-react';
import { cn, formatNumber } from '@/lib/utils';
import { Badge, Container, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { DocumentArt } from '@/components/brand/Illustrations';
import {
  DataTable, LoadError, NoValue, SearchInput, StatTile, TableCard, TableMessageRow, Td, Th, THead, planName, relativeOr, rowClass,
} from '../_components/admin-ui';

interface Sub {
  id: string; user_id: string; plan: string; billing: string;
  status: string; price: number; currency: string;
  current_period_start: string; current_period_end: string;
  profiles: { name: string; email: string } | null;
}

const STATUS_TONE: Record<string, 'success' | 'neutral' | 'danger' | 'warning'> = {
  active:    'success',
  cancelled: 'neutral',
  expired:   'danger',
  past_due:  'warning',
};

export default function SubscriptionsPage() {
  const [subs, setSubs]     = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState<string | null>(null);
  const [q, setQ]           = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    // Server-side (service_role behind requireAdmin) so the page works for any
    // admin regardless of profiles.role — a direct browser query is gated by
    // the subscriptions RLS policy and returns nothing for a hardcoded-email
    // admin. Mirrors /api/admin/stats and /api/admin/users. The endpoint
    // returns only display columns (never the paystack_* tokens).
    fetch('/api/admin/subscriptions', { cache: 'no-store' })
      .then(async r => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d?.error ?? `The subscriptions service answered ${r.status}.`);
        return d;
      })
      .then(d => { setSubs((d.subscriptions ?? []) as unknown as Sub[]); })
      // A failed load must not read as "0 active subs, ₦0 MRR".
      .catch((err: any) => { setSubs([]); setError(err?.message ?? 'Could not load subscriptions.'); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = subs.filter(s =>
    !q ||
    s.profiles?.email?.toLowerCase().includes(q.toLowerCase()) ||
    s.profiles?.name?.toLowerCase().includes(q.toLowerCase())
  );

  const active    = subs.filter(s => s.status === 'active');
  // Recurring revenue only, matching /api/admin/stats: annual / 12 plus
  // monthly. Day Passes are one-off (no auto-renew), so they are excluded.
  const mrr       = active.reduce((sum, s) =>
    sum + (s.billing === 'annually' ? (s.price ?? 0) / 12 : s.billing === 'monthly' ? (s.price ?? 0) : 0), 0);
  const arr       = mrr * 12;
  const daily     = active.filter(s => s.billing === 'daily').length;
  const monthly   = active.filter(s => s.billing === 'monthly').length;
  const annual    = active.filter(s => s.billing === 'annually').length;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader title="Subscriptions" description="Revenue and subscriber management." />

      {/* Revenue cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {[
          { label: 'Active subs',   value: active.length.toLocaleString(),     icon: <TrendingUp />, tone: 'primary' as const },
          // Recurring only, so the figure is lower than a total that counted Day Passes.
          { label: 'Est. MRR',      value: `₦${formatNumber(mrr)}`,            icon: <Wallet />,     tone: 'success' as const,
            hint: 'Monthly plus annual ÷ 12. Excludes Day Passes.' },
          { label: 'Est. ARR',      value: `₦${formatNumber(arr)}`,            icon: <Calendar />,   tone: 'success' as const,
            hint: 'MRR × 12. Excludes Day Passes.' },
          { label: 'Day / Mo / Yr', value: `${daily}/${monthly}/${annual}`,    icon: <Layers />,     tone: 'neutral' as const },
        ].map(c => (
          <StatTile key={c.label} label={c.label} icon={c.icon} tone={c.tone}
            value={loading ? <NoValue reason="Loading subscriptions" />
              : error ? <span className="text-ink-3">Unavailable</span> : c.value}
            hint={error ? 'Subscriptions could not be loaded' : c.hint} />
        ))}
      </div>

      {error && (
        <LoadError className="mb-6" title="Couldn’t load subscriptions" onRetry={load} retrying={loading}>
          {error}
        </LoadError>
      )}

      <TableCard
        toolbar={
          <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search by email or name…"
            aria-label="Search subscriptions by email or name" wrapperClassName="w-full sm:max-w-sm" />
        }
      >
        <DataTable caption="Subscriptions">
          <THead>
            <tr>
              <Th>User</Th>
              <Th>Plan</Th>
              <Th numeric>Amount</Th>
              <Th>Status</Th>
              <Th className="hidden sm:table-cell">Period ends</Th>
            </tr>
          </THead>
          <tbody>
            {loading ? (
              [1, 2, 3, 4, 5].map(i => (
                <tr key={i} className={rowClass}>
                  <Td colSpan={5}><Skeleton className="h-9" /></Td>
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <TableMessageRow colSpan={5}>
                <EmptyState compact
                  art={<DocumentArt className="h-20" />}
                  title={q ? 'No subscriptions match that search' : error ? 'Subscriptions could not be loaded' : 'No subscriptions yet'}
                  description={q ? 'Try a different email or name.'
                    : error ? 'This list is empty because the request failed, not because there are no subscribers.'
                    : 'Paid plans will appear here once members subscribe.'}
                  actions={q ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button> : undefined}
                />
              </TableMessageRow>
            ) : (
              filtered.map(sub => (
                <tr key={sub.id} className={rowClass}>
                  <Td className="w-full max-w-0">
                    <p className="truncate font-semibold text-ink">{sub.profiles?.name || '—'}</p>
                    <p className="truncate text-xs text-ink-4">
                      {sub.profiles?.email}
                      <span className="sm:hidden"> · ends {relativeOr(sub.current_period_end, '—')}</span>
                    </p>
                  </Td>
                  <Td>
                    <Badge tone="primary" size="sm">{planName(sub.plan)}</Badge>
                    <p className="mt-0.5 text-xs capitalize text-ink-4">{sub.billing}</p>
                  </Td>
                  <Td numeric className="font-semibold text-ink">
                    {typeof sub.price === 'number' ? `₦${sub.price.toLocaleString()}` : <NoValue reason="No price recorded" />}
                  </Td>
                  <Td>
                    <Badge tone={STATUS_TONE[sub.status] ?? 'neutral'} size="sm" className={cn('capitalize')}>
                      {sub.status.replace(/_/g, ' ')}
                    </Badge>
                  </Td>
                  <Td className="hidden whitespace-nowrap text-ink-3 sm:table-cell">
                    {relativeOr(sub.current_period_end, '—')}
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
