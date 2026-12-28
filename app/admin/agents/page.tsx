'use client';
// app/admin/agents/page.tsx — admin overview of all referral agents.
//
// One row per agent with their referral code + commission rate and headline
// performance (referred sign-ups, paying subscribers, charges, commission
// owed). The rate itself is edited on the per-user drill-in
// (/admin/users/[id]); this page is the at-a-glance roster + a link in.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Megaphone, ChevronRight, Users, CreditCard, Wallet, Info } from 'lucide-react';
import { Badge, Container, EmptyState, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import { formatNaira } from '@/lib/plan-display';
import {
  DataTable, LoadError, NoValue, SearchInput, StatTile, TableCard, TableMessageRow, Td, Th, THead, rowClass,
} from '../_components/admin-ui';

interface AgentRow {
  id: string;
  name: string | null;
  email: string;
  referral_code: string | null;
  commission_rate: number;
  suspended: boolean;
  created_at: string;
  signups: number;
  subscribers: number;
  charges: number;
  total_commission: number;
  unpaid_commission: number;
}

const naira = (n: number) => formatNaira(Math.round(Number(n ?? 0) * 100));

export default function AdminAgentsPage() {
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [loading, setLoading] = useState(true);
  // A failed load must not read as "0 agents, ₦0 owed".
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/agents');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `The agents service answered ${res.status}.`);
      setAgents(data.agents ?? []);
    } catch (err: any) {
      setAgents([]);
      setError(err?.message ?? 'Failed to load agents');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const tile = (v: React.ReactNode) => loading
    ? <NoValue reason="Loading agents" />
    : error ? <span className="text-ink-3">Unavailable</span> : v;

  const filtered = agents.filter(a => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return (a.name ?? '').toLowerCase().includes(needle)
      || a.email.toLowerCase().includes(needle)
      || (a.referral_code ?? '').toLowerCase().includes(needle);
  });

  const totals = agents.reduce((acc, a) => {
    acc.signups += a.signups; acc.subscribers += a.subscribers;
    acc.commission += a.total_commission; acc.unpaid += a.unpaid_commission;
    return acc;
  }, { signups: 0, subscribers: 0, commission: 0, unpaid: 0 });

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <PageHeader title="Agents" description="Referral partners and their performance." />

      <InlineAlert tone="primary" icon={<Info />} className="mb-6">
        Promote any user to an agent (and set their commission rate) from their{' '}
        <span className="font-semibold">Users → user → Role</span> page.
      </InlineAlert>

      {/* Totals */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label="Agents" value={tile(agents.length)} icon={<Megaphone />} tone="primary" />
        <StatTile label="Referred sign-ups" value={tile(totals.signups)} icon={<Users />} tone="primary" />
        <StatTile label="Paying subscribers" value={tile(totals.subscribers)} icon={<CreditCard />} tone="success" />
        <StatTile label="Commission owed" value={tile(naira(totals.unpaid))} icon={<Wallet />} tone="warning" />
      </div>

      {error && (
        <LoadError className="mb-6" title="Couldn’t load agents" onRetry={load} retrying={loading}>
          {error}
        </LoadError>
      )}

      <TableCard
        toolbar={
          <SearchInput
            value={q} onChange={e => setQ(e.target.value)}
            placeholder="Search by name, email, or code…"
            aria-label="Search agents by name, email, or referral code"
            wrapperClassName="w-full sm:max-w-sm"
          />
        }
      >
        <DataTable caption="Referral agents">
          <THead>
            <tr>
              <Th>Agent</Th>
              <Th className="hidden md:table-cell">Code</Th>
              <Th numeric className="hidden sm:table-cell">Rate</Th>
              <Th numeric className="hidden lg:table-cell">Sign-ups</Th>
              <Th numeric className="hidden lg:table-cell">Subscribers</Th>
              <Th numeric>Commission</Th>
              <Th><span className="sr-only">Actions</span></Th>
            </tr>
          </THead>
          <tbody>
            {loading ? (
              [0, 1, 2].map(i => (
                <tr key={i} className={rowClass}>
                  <Td colSpan={7}><Skeleton className="h-9" /></Td>
                </tr>
              ))
            ) : error ? (
              <TableMessageRow colSpan={7}>
                <p className="py-6 text-center text-sm text-ink-3">No agents to show because the list failed to load.</p>
              </TableMessageRow>
            ) : filtered.length === 0 ? (
              <TableMessageRow colSpan={7}>
                <EmptyState compact
                  art={<SearchArt className="h-20" />}
                  title={agents.length === 0 ? 'No agents yet. Promote a user to an agent to get started.' : 'No agents match your search.'}
                  actions={agents.length > 0 ? <Button size="sm" variant="secondary" onClick={() => setQ('')}>Clear search</Button> : undefined}
                />
              </TableMessageRow>
            ) : (
              filtered.map(a => (
                <tr key={a.id} className={rowClass}>
                  <Td className="w-full max-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-semibold text-ink">{a.name || a.email.split('@')[0]}</span>
                      {a.suspended && <Badge tone="danger" size="sm">Suspended</Badge>}
                    </div>
                    <p className="truncate text-xs text-ink-4">
                      {a.email}
                      <span className="sm:hidden"> · {a.commission_rate}%</span>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-ink-3 md:hidden">{a.referral_code ?? '—'}</p>
                  </Td>
                  <Td className="hidden font-mono text-xs text-ink-3 md:table-cell">{a.referral_code ?? '—'}</Td>
                  <Td numeric className="hidden text-ink sm:table-cell">{a.commission_rate}%</Td>
                  <Td numeric className="hidden lg:table-cell">{a.signups}</Td>
                  <Td numeric className="hidden lg:table-cell">{a.subscribers}</Td>
                  <Td numeric>
                    <span className="font-semibold text-ink">{naira(a.total_commission)}</span>
                    {a.unpaid_commission > 0 && (
                      <span className="block text-xs font-medium text-warning-ink">{naira(a.unpaid_commission)} owed</span>
                    )}
                  </Td>
                  <Td className="text-right">
                    <Link href={`/admin/users/${a.id}`}
                      className="inline-flex h-11 items-center gap-1 rounded-md px-2 text-[13px] font-semibold text-primary-ink transition-colors hover:bg-primary-soft md:h-8"
                      aria-label={`Manage ${a.name || a.email}`}>
                      Manage <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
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
