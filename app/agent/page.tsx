'use client';
// app/agent/page.tsx — the agent's referral dashboard.
//
// Shows the agent's shareable link plus the four numbers they care about —
// clicks, sign-ups, paying subscribers, and commission earned — followed by a
// plan-mix breakdown and a recent-conversions table. No CV / AI tools here:
// an agent's job is to promote the platform, not to job-hunt. All data comes
// from /api/agent/stats (agent-only, service-role aggregated).
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  MousePointerClick, Users, BadgeCheck, Wallet, Copy, Check,
  Link2, Info, TrendingUp, ListOrdered, Receipt,
} from 'lucide-react';
import { useUIStore } from '@/lib/store';
import { formatNaira } from '@/lib/plan-display';
import { Badge, EmptyState, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { ApplicationsArt } from '@/components/brand/Illustrations';
import { DataTable, LoadError, SectionCard, StatTile, THead, Td, Th, planName, rowClass } from '@/app/admin/_components/admin-ui';

interface PlanRow { plan: string; count: number; gross: number; commission: number; }
interface RecentRow {
  plan: string; billing: string | null; amount: number;
  commission_amount: number; commission_rate: number; status: string; created_at: string;
}
interface Stats {
  referralCode: string | null;
  commissionRate: number;
  clicks: number;
  signups: number;
  subscriptions: number;
  subscribers: number;
  totalCommission: number;
  pendingCommission: number;
  paidCommission: number;
  planBreakdown: PlanRow[];
  recent: RecentRow[];
}

const naira = (n: number) => formatNaira(Math.round(Number(n ?? 0) * 100));
// The page origin never changes, so there is nothing to subscribe to.
const subscribeNoop = () => () => {};
const billingLabel = (b: string | null) =>
  b === 'annually' ? 'Annual' : b === 'monthly' ? 'Monthly' : b === 'daily' ? 'Day' : (b ?? '—');
// Display-only: badge tone for a conversion's commission status.
const statusTone = (status: string) =>
  status === 'paid' ? 'success' as const : status === 'reversed' ? 'danger' as const : 'warning' as const;

export default function AgentPortalPage() {
  const { toast } = useUIStore();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  // A failed load must not read as "0 clicks, ₦0 earned, rate not set".
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState(false);
  // Read on the client for the referral link ('' while server rendering).
  const origin = useSyncExternalStore(subscribeNoop, () => window.location.origin, () => '');

  // Bumped by Retry to run the request again.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/agent/stats')
      .then(async res => {
        if (!res.ok) { if (!cancelled) setLoadError(true); return; }
        const data: Stats = await res.json();
        if (!cancelled) { setStats(data); setLoadError(false); }
      })
      .catch(() => { if (!cancelled) setLoadError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  function retry() {
    setLoading(true);
    setLoadError(false);
    setAttempt(a => a + 1);
  }

  const referralLink = stats?.referralCode ? `${origin}/r/${stats.referralCode}` : '';

  async function copyLink() {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      toast('Referral link copied!', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Copy failed — select and copy manually.', 'error');
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading your referral dashboard">
        <Skeleton className="h-28 w-full rounded-lg" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 rounded-lg" />)}
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  // No stats means the request failed: show that, never zeros or "not set yet".
  const failed = loadError || !stats;
  const rate = stats?.commissionRate ?? 0;

  const cards = [
    { label: 'Link clicks',   value: stats?.clicks ?? 0,        icon: MousePointerClick, tone: 'primary' as const },
    { label: 'Sign-ups',      value: stats?.signups ?? 0,       icon: Users,             tone: 'navy' as const },
    { label: 'Subscribers',   value: stats?.subscribers ?? 0,   icon: BadgeCheck,        tone: 'success' as const },
    { label: 'Commission',    value: naira(stats?.totalCommission ?? 0), icon: Wallet,   tone: 'warning' as const },
  ];

  return (
    <div className="space-y-6">
      {/* Intro */}
      <PageHeader
        title="Your referral dashboard"
        className="pb-0"
        description={
          <>
            Share your link, bring people to RiveTalent AI, and earn{' '}
            {rate > 0
              ? <strong className="font-semibold text-ink">{rate}%</strong>
              : 'a commission'} on every subscription they pay for.
          </>
        }
      />

      {failed ? (
        <LoadError title="Couldn’t load your referral stats" onRetry={retry}>
          Your link, clicks and commission aren’t shown because the request failed, not because they are zero.
        </LoadError>
      ) : (
        <>
          {/* Referral link */}
          <SectionCard title="Your referral link" icon={<Link2 />} iconTone="primary">
            {stats?.referralCode ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  readOnly value={referralLink}
                  onFocus={e => e.currentTarget.select()}
                  aria-label="Your referral link"
                  className="flex-1 font-mono md:text-[13px]"
                />
                <Button onClick={copyLink} className="shrink-0">
                  {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
              </div>
            ) : (
              <p className="text-sm text-ink-3">
                Your referral link is being set up. Check back shortly, or contact support if it doesn&apos;t appear.
              </p>
            )}
            <p className="mt-3 flex items-start gap-1.5 text-xs leading-relaxed text-ink-3">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Post it on your page, bio, or chats. Anyone who signs up within 30 days of clicking is counted as yours.
            </p>
          </SectionCard>

          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {cards.map(({ label, value, icon: Icon, tone }) => (
              <StatTile key={label} label={label} value={value} icon={<Icon />} tone={tone} />
            ))}
          </div>

          {/* Commission summary */}
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
              <p className="mb-1 text-[13px] font-medium text-ink-3">Your commission rate</p>
              <p className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-ink tabular">{rate}%</p>
              {rate === 0 && (
                <p className="mt-2 rounded-md bg-warning-soft px-2.5 py-1.5 text-xs leading-relaxed text-warning-ink">
                  Not set yet — your conversions are tracked and your rate applies to future payments once an admin sets it.
                </p>
              )}
            </div>
            <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
              <p className="mb-1 text-[13px] font-medium text-ink-3">Pending payout</p>
              <p className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-ink tabular">{naira(stats?.pendingCommission ?? 0)}</p>
              <p className="mt-1 text-xs text-ink-3">Earned, awaiting payout.</p>
            </div>
            <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
              <p className="mb-1 text-[13px] font-medium text-ink-3">Paid out</p>
              <p className="text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-ink tabular">{naira(stats?.paidCommission ?? 0)}</p>
              <p className="mt-1 text-xs text-ink-3">Settled to date.</p>
            </div>
          </div>

          {/* Plan breakdown */}
          {(stats?.planBreakdown?.length ?? 0) > 0 && (
            <SectionCard title="Subscriptions by plan" icon={<TrendingUp />} iconTone="primary" bodyClassName="px-4 py-1 sm:px-5">
              <ul className="divide-y divide-line">
                {stats!.planBreakdown.map(row => (
                  <li key={row.plan} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge tone="primary" size="sm">{planName(row.plan)}</Badge>
                      <span className="text-[13px] text-ink-3 tabular">{row.count} {row.count === 1 ? 'payment' : 'payments'}</span>
                    </div>
                    <span className="text-sm font-semibold text-ink tabular">{naira(row.commission)}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {/* Recent conversions */}
          <SectionCard title="Recent conversions" icon={<Receipt />} bodyClassName="p-0">
            {(stats?.recent?.length ?? 0) === 0 ? (
              <EmptyState
                compact
                art={<ApplicationsArt className="h-20" />}
                title="No subscriptions yet"
                description="Share your link to get started. Conversions show up here."
              />
            ) : (
              <DataTable caption="Recent conversions">
                <THead>
                  <tr>
                    <Th>Plan</Th>
                    <Th>Billing</Th>
                    <Th numeric>Amount</Th>
                    <Th numeric>Your cut</Th>
                    <Th>Status</Th>
                    <Th numeric>Date</Th>
                  </tr>
                </THead>
                <tbody>
                  {stats!.recent.map((r, i) => (
                    <tr key={i} className={rowClass}>
                      <Td><Badge tone="neutral" size="sm">{planName(r.plan)}</Badge></Td>
                      <Td className="text-ink-3">{billingLabel(r.billing)}</Td>
                      <Td numeric className="text-ink-3">{naira(r.amount)}</Td>
                      <Td numeric className="font-semibold text-ink">{naira(r.commission_amount)}</Td>
                      <Td>
                        <Badge tone={statusTone(r.status)} size="sm" className="capitalize">{r.status}</Badge>
                      </Td>
                      <Td numeric className="text-ink-3">{new Date(r.created_at).toLocaleDateString()}</Td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </SectionCard>
        </>
      )}

      {/* How it works */}
      <SectionCard title="How it works" icon={<ListOrdered />} className="bg-surface-2/40">
        <ol className="space-y-3 text-sm text-ink-2">
          {[
            <>Share your referral link anywhere you have an audience.</>,
            <>People who click are remembered for 30 days. When they create an account, they&apos;re counted as your sign-up.</>,
            <>When one of your sign-ups buys a Day Pass or Pro plan, you earn your set percentage of that payment.</>,
            <>Commission accrues here as “pending”, then moves to “paid” once it&apos;s settled to you.</>,
          ].map((step, i) => (
            <li key={i} className="flex gap-3">
              <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-ink tabular">
                {i + 1}
              </span>
              <span className="pt-0.5 leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      </SectionCard>
    </div>
  );
}
