'use client';
import { useCallback, useEffect, useState } from 'react';
import { TrendingUp, Users, Wallet, MousePointerClick, Lightbulb } from 'lucide-react';
import { formatNumber } from '@/lib/utils';
import { Container, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { LoadError, NoValue, SectionCard, StatTile, percentOf } from '../_components/admin-ui';

type Counts = { users: number; pro: number; daily: number; free: number; revenue: number };

export default function AdminAnalyticsPage() {
  // null until the stats load succeeds: a failed request must not render
  // as "0 users" and "₦0".
  const [counts, setCounts] = useState<Counts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    // The previous implementation called
    //   supabase.from('profiles').select('plan')
    // from the browser client. PostgREST caps responses at db-max-rows
    // (1000) regardless of the client limit, so as soon as the user
    // base crossed 1k the page started lying about totals + MRR (only
    // the first 1000 rows were filter-counted). Route through
    // /api/admin/stats which does the head-count under service_role on
    // the server — same source the /admin overview already uses.
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stats', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || typeof data.activeUsers !== 'number') {
        throw new Error(data?.error ?? `The stats service answered ${res.status}.`);
      }
      const users = Number(data.activeUsers ?? 0);
      const pro   = Number(data.pro         ?? 0);
      const daily = Number(data.daily       ?? 0);
      setCounts({
        users,
        pro,
        daily,
        // Free is everyone who isn't paid / admin. The stats route
        // doesn't expose an admin count yet, so this matches what the
        // /admin overview shows.
        free:    Math.max(0, users - pro - daily),
        revenue: Number(data.mrr ?? 0),
      });
    } catch (err: any) {
      setCounts(null);
      setError(err?.message ?? 'The stats service did not answer.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const conversion = counts ? percentOf(counts.pro + counts.daily, counts.users) : null;

  const cards = !counts ? [] : [
    { label: 'Total users',     value: formatNumber(counts.users),         icon: <Users />,             tone: 'primary' as const },
    { label: 'Pro subscribers', value: formatNumber(counts.pro),           icon: <TrendingUp />,        tone: 'success' as const },
    { label: 'Day Pass users',  value: formatNumber(counts.daily),         icon: <MousePointerClick />, tone: 'primary' as const },
    { label: 'Est. MRR (₦)',    value: `₦${formatNumber(counts.revenue)}`, icon: <Wallet />,            tone: 'success' as const },
  ];

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader title="Analytics" description="Live data from your Supabase database." />

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4" aria-busy="true">
          {[1,2,3,4].map(i => <Skeleton key={i} className="h-[104px] rounded-lg" />)}
        </div>
      ) : !counts ? (
        <LoadError title="Analytics are unavailable" onRetry={load} retrying={loading}>
          {error} No figures are shown rather than zeros that could be mistaken for real numbers.
        </LoadError>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {cards.map(c => (
              <StatTile key={c.label} label={c.label} value={c.value} icon={c.icon} tone={c.tone} />
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Plan breakdown */}
            <SectionCard title="Plan distribution" className="lg:col-span-2">
              <div className="space-y-4">
                {[
                  { label: 'Free',     value: counts.free,  total: counts.users, color: 'bg-ink-4/50' },
                  { label: 'Day Pass', value: counts.daily, total: counts.users, color: 'bg-primary' },
                  { label: 'Pro',      value: counts.pro,   total: counts.users, color: 'bg-success' },
                ].map(row => {
                  const pct = percentOf(row.value, counts.users);
                  return (
                    <div key={row.label}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="font-medium text-ink-2">{row.label}</span>
                        <span className="tabular text-ink-3">
                          {row.value} ({pct === null ? <NoValue reason="No registered users yet, so there is no share to show" /> : `${pct}%`})
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                        <div className={`h-full rounded-full transition-all duration-500 motion-reduce:transition-none ${row.color}`} style={{ width: `${pct ?? 0}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>

            <InlineAlert tone="primary" icon={<Lightbulb />} title="Paid conversion" className="h-fit">
              {conversion === null
                ? 'No registered users yet, so there is no conversion rate to show.'
                : counts.pro + counts.daily === 0
                  ? 'No paid users yet. Share your site and consider running a launch promotion.'
                  : `${conversion}% of registered users are on a paid plan (Pro or Day Pass) right now.`}
            </InlineAlert>
          </div>
        </>
      )}
    </Container>
  );
}
