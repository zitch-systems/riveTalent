'use client';
import { useEffect, useState, useCallback } from 'react';
import { Receipt, RefreshCw, Wallet, Users, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Container, EmptyState, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { DocumentArt } from '@/components/brand/Illustrations';
import {
  DataTable, LoadError, NoValue, SearchInput, StatTile, TableCard, TableMessageRow, Td, Th, THead, rowClass, validDate,
} from '../_components/admin-ui';

// Admin Payments — chronological history of successful Paystack charges.
// Data comes from /api/admin/payments (service-side; the browser never holds
// Paystack credentials). This is the authoritative "who has paid, over time"
// view — the subscriptions table only keeps each user's current state.

interface Payment {
  reference:     string;
  paidAt:        string | null;
  amount:        number;
  currency:      string;
  plan:          string | null;
  userId:        string | null;
  customerName:  string | null;
  customerEmail: string | null;
  channel:       string | null;
  status:        string;
}

const PLAN_LABEL: Record<string, string> = {
  pro_monthly:  'Pro · Monthly',
  pro_annual:   'Pro · Annual',
  pro_annually: 'Pro · Annual',
  pro:          'Pro',
  daily:        'Day Pass',
};

function fmtDate(iso: string | null): string {
  const d = validDate(iso);
  if (!d) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function PaymentsPage() {
  const [payments, setPayments]       = useState<Payment[]>([]);
  const [loading, setLoading]         = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage]               = useState(1);
  const [hasMore, setHasMore]         = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [q, setQ]                     = useState('');

  const load = useCallback(async (p: number, append: boolean) => {
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const r = await fetch(`/api/admin/payments?page=${p}`, { cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d?.error ?? `The payments service answered ${r.status}.`);
      const txns = (d.transactions ?? []) as Payment[];
      setPayments(prev => (append ? [...prev, ...txns] : txns));
      setHasMore(!!d.hasMore);
      setError(d.error ?? null);
      setPage(p);
    } catch (err: any) {
      if (!append) { setPayments([]); setHasMore(false); }
      setError(err?.message ?? 'Could not load payments.');
    } finally {
      if (append) setLoadingMore(false); else setLoading(false);
    }
  }, []);

  useEffect(() => { load(1, false); }, [load]);

  const filtered = payments.filter(p =>
    !q ||
    p.customerEmail?.toLowerCase().includes(q.toLowerCase()) ||
    p.customerName?.toLowerCase().includes(q.toLowerCase()) ||
    p.reference?.toLowerCase().includes(q.toLowerCase())
  );

  const totalCollected = payments.reduce((s, p) => s + (p.amount ?? 0), 0);
  const uniquePayers   = new Set(payments.map(p => p.customerEmail ?? p.userId ?? p.reference)).size;
  // A failed load (the route answers 200 with `error` on a Paystack outage)
  // leaves nothing to sum: show "unavailable", never "₦0".
  const unavailable = !loading && !!error && payments.length === 0;
  const tileValue = (v: string) => loading
    ? <NoValue reason="Loading payments" />
    : unavailable ? <span className="text-ink-3">Unavailable</span> : v;

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader
        title="Payments"
        description="History of successful charges from Paystack."
        actions={
          <Button variant="secondary" size="sm" onClick={() => load(1, false)} disabled={loading} className="h-11 sm:h-9">
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} aria-hidden="true" /> Refresh
          </Button>
        }
      />

      {/* Summary — over the payments currently loaded */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {[
          { label: 'Payments shown', value: payments.length.toLocaleString(),                   icon: <Receipt />, tone: 'primary' as const },
          { label: 'Total (shown)',  value: `₦${Math.round(totalCollected).toLocaleString()}`, icon: <Wallet />,  tone: 'success' as const },
          { label: 'Unique payers',  value: uniquePayers.toLocaleString(),                      icon: <Users />,   tone: 'neutral' as const },
        ].map((c, i) => (
          <StatTile key={c.label} label={c.label} value={tileValue(c.value)} icon={c.icon} tone={c.tone}
            hint={unavailable ? 'Payments could not be loaded' : undefined}
            className={cn(i === 2 && 'col-span-2 md:col-span-1')} />
        ))}
      </div>

      {error && (unavailable ? (
        <LoadError className="mb-6" title="Couldn’t load payments from Paystack" onRetry={() => load(1, false)} retrying={loading}>
          {error}
        </LoadError>
      ) : (
        <InlineAlert tone="warning" className="mb-6" icon={<AlertTriangle />}>
          {error}
        </InlineAlert>
      ))}

      <TableCard
        toolbar={
          <SearchInput value={q} onChange={e => setQ(e.target.value)} placeholder="Search email, name or reference…"
            aria-label="Search payments by email, name or reference" wrapperClassName="w-full sm:max-w-sm" />
        }
        footer={
          // Pagination — disabled while a search filter is active, since
          // search only spans the rows already loaded.
          hasMore && !q && !loading ? (
            <div className="flex justify-center border-t border-line px-4 py-3">
              <Button variant="secondary" size="sm" onClick={() => load(page + 1, true)} disabled={loadingMore}
                loading={loadingMore} className="h-11 md:h-9">
                {loadingMore ? 'Loading…' : 'Load older payments'}
              </Button>
            </div>
          ) : undefined
        }
      >
        <DataTable caption="Successful payments">
          <THead>
            <tr>
              <Th className="hidden sm:table-cell">Date</Th>
              <Th>Customer</Th>
              <Th>Plan</Th>
              <Th numeric>Amount</Th>
              <Th className="hidden md:table-cell">Channel</Th>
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
                  title={q ? 'No loaded payments match that search' : error ? 'Payments could not be loaded' : 'No payments yet'}
                  description={q ? 'Nothing loaded matches that search. Clear it, or load older payments first.'
                    : error ? 'This list is empty because the request failed, not because there are no payments.'
                    : 'Successful Paystack charges will appear here.'}
                  actions={q ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button> : undefined}
                />
              </TableMessageRow>
            ) : (
              filtered.map(p => (
                <tr key={p.reference || `${p.customerEmail}-${p.paidAt}`} className={rowClass}>
                  <Td className="hidden whitespace-nowrap text-ink-3 sm:table-cell">{fmtDate(p.paidAt)}</Td>
                  <Td className="w-full max-w-0">
                    <p className="truncate font-semibold text-ink">{p.customerName || '—'}</p>
                    <p className="truncate text-xs text-ink-4">
                      {p.customerEmail || p.reference}
                      <span className="sm:hidden"> · {fmtDate(p.paidAt)}</span>
                    </p>
                  </Td>
                  <Td>
                    <Badge tone="primary" size="sm">
                      {p.plan ? (PLAN_LABEL[p.plan] ?? p.plan) : '—'}
                    </Badge>
                  </Td>
                  <Td numeric className="font-semibold text-ink">
                    {p.currency === 'NGN' ? '₦' : `${p.currency} `}{(p.amount ?? 0).toLocaleString()}
                  </Td>
                  <Td className="hidden capitalize text-ink-3 md:table-cell">{p.channel || '—'}</Td>
                </tr>
              ))
            )}
          </tbody>
        </DataTable>
      </TableCard>
    </Container>
  );
}
