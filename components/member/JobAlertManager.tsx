'use client';
// components/member/JobAlertManager.tsx — create / list / delete job alerts.
//
// Entitlement comes from the server (`canCreate` on the GET response), not
// from the client plan store: that copy lives in localStorage where a user
// can edit it, and resolvePlan's expiry handling is subtle enough that a
// second client-side implementation would drift from the cron's filter.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, MailX, Plus, RotateCw, Trash2, Lock } from 'lucide-react';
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

// 'all' first, then the real categories. Keys match `jobs.category` exactly:
// the admin job form and the listing filters use the same map.
const CATEGORY_OPTIONS = Object.entries(CATEGORY_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export function JobAlertManager() {
  const { toast } = useUIStore();
  const [alerts, setAlerts]   = useState<Alert[]>([]);
  const [canCreate, setCan]   = useState(false);
  const [confirmed, setConf]  = useState(true);
  const [emails, setEmails]   = useState<'on' | 'off' | 'blocked'>('on');
  const [status, setStatus]   = useState<'loading' | 'failed' | 'ready'>('loading');
  const [saving, setSaving]   = useState(false);
  const [busyId, setBusyId]   = useState<string | null>(null);
  const [category, setCat]    = useState('all');
  const [keywords, setKw]     = useState('');

  const load = useCallback(async () => {
    try {
      const res  = await fetch('/api/alerts', { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error('Could not load your alerts.');
      const data = await res.json();
      setAlerts(data.alerts ?? []);
      setCan(!!data.canCreate);
      setConf(data.emailConfirmed !== false);
      setEmails(data.emails ?? 'on');
      setStatus('ready');
    } catch {
      setStatus('failed');
    }
  }, []);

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
      toast(emails === 'on' ? 'Alert created. New matches arrive each morning.' : 'Alert created.', 'success');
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
        {status === 'loading' ? (
          <div role="status" className="flex items-center gap-2.5 text-sm text-ink-3">
            <Spinner className="text-primary" /> Loading your alerts…
          </div>
        ) : status === 'failed' ? (
          <div role="alert" className="flex flex-col items-start gap-3 text-sm text-ink-2">
            <p>Your job alerts didn’t load. Any alerts you have are still active.</p>
            <Button variant="secondary" size="sm" onClick={() => { setStatus('loading'); void load(); }} className="max-sm:h-11">
              <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
            </Button>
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

            {emails !== 'on' && (
              <InlineAlert tone="warning" icon={<MailX />} title="Your alert emails are not being sent" className="mb-5">
                {emails === 'off' ? (
                  <>You turned them off. Turn on job alerts in your <Link href="/profile/billing#emails" className="font-semibold underline underline-offset-2">email settings</Link> to get them again.</>
                ) : (
                  <>Emails to your address came back or were reported as spam, so we stopped sending. <Link href="/contact" className="font-semibold underline underline-offset-2">Contact us</Link> to turn them on again.</>
                )}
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
          </>
        )}

        {/* Someone whose Pro plan has ended still sees, and can delete, the
            alerts they made. */}
        {status === 'ready' && (canCreate || alerts.length > 0) && (
          <div className="mt-6 border-t border-line pt-5">
            <h3 className="mb-3 text-sm font-bold text-ink-3">{canCreate ? 'Your alerts' : 'Your alerts (paused until you renew Pro)'}</h3>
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
        )}
      </div>
    </Card>
  );
}
