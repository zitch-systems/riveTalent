'use client';
// components/member/JobAlertManager.tsx — create / list / delete job alerts.
//
// This is the missing half of the alerts feature. /api/alerts has existed
// with full GET+POST+DELETE for a while, but nothing in the app ever called
// it, so `job_alerts` stayed empty and the daily cron's alert branch — which
// loops over exactly that table — has never sent a single email. The
// register page meanwhile advertises "Daily alerts for roles that fit you".
//
// Entitlement comes from the server (`canCreate` on the GET response), not
// from the client plan store: that copy lives in localStorage where a user
// can edit it, and resolvePlan's expiry handling is subtle enough that a
// second client-side implementation would drift from the cron's filter.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, Plus, Trash2, Lock } from 'lucide-react';
import { CATEGORY_META, cn } from '@/lib/utils';
import { useUIStore } from '@/lib/store';
import { Badge, Card, IconBadge, InlineAlert } from '@/components/ui/primitives';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';

type Alert = {
  id: string;
  category: string | null;
  keywords: string | null;
  frequency: string;
  active: boolean;
};

// 'all' first, then the real categories. Keys match `jobs.category` exactly
// (CATEGORY_META is the same map the admin job form and the listing filters
// use), which matters because the cron compares them case-insensitively.
const CATEGORY_OPTIONS = Object.entries(CATEGORY_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export function JobAlertManager() {
  const { toast } = useUIStore();
  const [alerts, setAlerts]   = useState<Alert[]>([]);
  const [canCreate, setCan]   = useState(false);
  const [confirmed, setConf]  = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [busyId, setBusyId]   = useState<string | null>(null);
  const [category, setCat]    = useState('all');
  const [keywords, setKw]     = useState('');

  const load = useCallback(async () => {
    try {
      const res  = await fetch('/api/alerts');
      if (!res.ok) throw new Error('Could not load your alerts.');
      const data = await res.json();
      setAlerts(data.alerts ?? []);
      setCan(!!data.canCreate);
      setConf(data.emailConfirmed !== false);
    } catch {
      toast('Could not load your job alerts.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res  = await fetch('/api/alerts', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ category, keywords: keywords.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Could not create the alert.');
      setAlerts(prev => [data.alert, ...prev]);
      setKw('');
      setCat('all');
      toast('Alert created. New matches arrive each morning.', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Could not create the alert.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (busyId) return;
    setBusyId(id);
    // Keep a copy so a failed delete can put the row back rather than
    // leaving the list disagreeing with the database.
    const previous = alerts;
    setAlerts(prev => prev.filter(a => a.id !== id));
    try {
      const res = await fetch('/api/alerts', {
        method:  'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id }),
      });
      if (!res.ok) throw new Error('Could not delete the alert.');
      toast('Alert removed.', 'success');
    } catch (err: any) {
      setAlerts(previous);
      toast(err?.message ?? 'Could not delete the alert.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card as="section" padding="none" aria-labelledby="job-alerts-title" className="min-w-0">
      <div className="flex items-start gap-3.5 border-b border-line px-5 py-4 sm:px-6">
        <IconBadge tone="primary"><BellRing /></IconBadge>
        <div className="min-w-0">
          <h2 id="job-alerts-title" className="text-[15px] font-bold leading-snug tracking-[-0.01em] text-ink">Job alert emails</h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">
            Get new roles matching your search emailed to you each morning.
          </p>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {loading ? (
          <div role="status" className="flex items-center gap-2.5 text-sm text-ink-3">
            <Spinner className="text-primary" /> Loading your alerts…
          </div>
        ) : !canCreate ? (
          <div className="flex flex-col gap-3.5 rounded-lg border border-dashed border-line-strong bg-surface-2 p-4 sm:flex-row sm:items-start sm:p-5">
            <IconBadge tone="neutral" size="sm" className="bg-surface ring-1 ring-inset ring-line"><Lock /></IconBadge>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Job alerts are a Pro feature.</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
                Upgrade to a monthly or annual plan and we&apos;ll email you new roles
                that match your search, every morning.
              </p>
              <Link href="/pricing" className={cn(buttonVariants({ variant: 'primary', size: 'sm' }), 'mt-4 max-sm:h-11')}>
                View plans
              </Link>
            </div>
          </div>
        ) : (
          <>
            {!confirmed && (
              <InlineAlert tone="warning" className="mb-5">
                Confirm your email address before creating an alert — check your inbox
                for the verification link.
              </InlineAlert>
            )}

            {/* One inline row from `sm`; stacked on phones. */}
            <form onSubmit={create} className="grid gap-4 sm:grid-cols-[minmax(0,210px)_minmax(0,1fr)_auto] sm:items-end">
              <Field id="job-alert-category" label="Category">
                <Select id="job-alert-category" value={category} onChange={e => setCat(e.target.value)} disabled={saving}>
                  {CATEGORY_OPTIONS.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </Select>
              </Field>
              <Field id="job-alert-keywords" label="Keywords" optional>
                <Input
                  id="job-alert-keywords"
                  type="text"
                  value={keywords}
                  maxLength={200}
                  placeholder="e.g. react, senior"
                  onChange={e => setKw(e.target.value)}
                  disabled={saving}
                  aria-describedby="job-alert-keywords-hint"
                />
              </Field>
              <Button type="submit" loading={saving} disabled={saving} className="w-full sm:w-auto">
                {!saving && <Plus className="h-4 w-4" aria-hidden="true" />}
                Create alert
              </Button>
            </form>
            <p id="job-alert-keywords-hint" className="mt-2.5 text-[13px] leading-relaxed text-ink-4">
              Every keyword must appear in the job title or company name. Leave it
              blank to get everything in the category.
            </p>

            <div className="mt-6 border-t border-line pt-5">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-ink-3">Your alerts</h3>
              {alerts.length === 0 ? (
                <p className="rounded-lg border border-dashed border-line-strong px-4 py-5 text-center text-sm text-ink-3">
                  No alerts yet. Create one above.
                </p>
              ) : (
                <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line">
                  {alerts.map(a => {
                    const catKey   = (a.category ?? 'all') as keyof typeof CATEGORY_META;
                    const catLabel = CATEGORY_META[catKey]?.label ?? a.category ?? 'All Jobs';
                    return (
                      <li key={a.id} className="flex items-center gap-3 py-1.5 pl-4 pr-1.5">
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1">
                          <Badge tone="primary">{catLabel}</Badge>
                          {a.keywords
                            ? <span className="min-w-0 truncate text-sm text-ink-2">{a.keywords}</span>
                            : <span className="text-sm text-ink-4">all roles</span>}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => remove(a.id)}
                          disabled={busyId === a.id}
                          aria-label={`Delete ${catLabel} alert`}
                          className="text-ink-3 hover:bg-danger-soft hover:text-danger-ink"
                        >
                          {busyId === a.id ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
