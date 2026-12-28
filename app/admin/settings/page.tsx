'use client';
import { useCallback, useEffect, useState } from 'react';
import { Save, KeyRound, Globe, Bell, Info, Smartphone, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useUIStore } from '@/lib/store';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { Container, InlineAlert, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { LoadError, SectionCard, checkboxClass, relativeOr } from '../_components/admin-ui';

// Last successfully SAVED values, kept as a local cache only. The form never
// reads it: live values from GET /api/admin/settings always win, so a stale
// copy on this device can't overwrite production kill switches.
const STORAGE_KEY = 'rj44-admin-settings';

interface Settings {
  siteName:      string;
  supportEmail:  string;
  jobsPerPage:   string;
  notifyNewUser: boolean;
  notifyNewSub:  boolean;
  notifyPayFail: boolean;
  notifyDailySync: boolean;
  // Mobile App controls
  mobileMaintenance:    boolean;
  allowSignups:         boolean;
  mobileMinVersion:     string;
  mobileBannerText:     string;
  mobileFreeApplyLimit: string;
  jobArchiveDays:       string;
}

// Built-in values. Only shown when the server has no saved settings row, and
// then only behind an explicit warning (see `status === 'empty'`).
const DEFAULTS: Settings = {
  siteName:      'RiveTalent AI',
  supportEmail:  'hello@remotejobs44.com',
  jobsPerPage:   '12',
  notifyNewUser: true,
  notifyNewSub:  true,
  notifyPayFail: true,
  notifyDailySync: false,
  mobileMaintenance:    false,
  allowSignups:         true,
  mobileMinVersion:     '',
  mobileBannerText:     '',
  mobileFreeApplyLimit: '10',
  jobArchiveDays:       '45',
};

// Coerce a server row onto the form's shape. Columns left NULL in the row
// fall back to the built-in value for that field only.
function fromServer(row: Record<string, unknown>): Settings {
  const out = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) {
    const v = row[key];
    if (v === null || v === undefined) continue;
    if (typeof DEFAULTS[key] === 'boolean') (out as Record<string, unknown>)[key] = v === true || v === 'true';
    else (out as Record<string, unknown>)[key] = String(v);
  }
  return out;
}

// loading: fetching live values. ready: live values loaded. empty: the server
// answered but has no saved row (or the table isn't set up). error: the
// request failed, so we don't know the live values at all.
type LoadStatus = 'loading' | 'ready' | 'empty' | 'error';

export default function AdminSettingsPage() {
  const { toast } = useUIStore();
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  // With no saved row, Save stays off until the admin confirms the values
  // shown are the ones they want to make live.
  const [ackDefaults, setAckDefaults] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    setLoadError(null);
    try {
      const res = await fetch('/api/admin/settings', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error ?? `The settings service answered ${res.status}.`);
      if (data.settings) {
        setSettings(fromServer(data.settings));
        setUpdatedAt(typeof data.settings.updated_at === 'string' ? data.settings.updated_at : null);
        setStatus('ready');
      } else {
        setSettings(DEFAULTS);
        setUpdatedAt(null);
        setAckDefaults(false);
        setStatus('empty');
      }
    } catch (err: any) {
      setLoadError(err?.message ?? 'Could not reach the settings service.');
      setStatus('error');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setSettings(prev => ({ ...prev, [key]: value }));
  }

  const canSave = !saving && (status === 'ready' || (status === 'empty' && ackDefaults));

  async function handleSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Could not save settings.');
      if (data?.note) {
        // The route answers 200 with a note when the site_settings table is
        // missing: nothing was stored on the server.
        toast('Not saved: the site_settings table is not set up on the server, so nothing changed.', 'warning', 7000);
        return;
      }
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
      setUpdatedAt(new Date().toISOString());
      setStatus('ready');
      toast('Settings saved', 'success');
    } catch (err: any) {
      toast(`${err?.message ?? 'Could not save settings.'} Nothing was changed on the server.`, 'error', 6000);
    } finally {
      setSaving(false);
    }
  }

  if (status === 'loading') {
    return (
      <Container size="wide" className="py-6 sm:py-8">
        <div className="max-w-3xl">
          <PageHeader title="Settings" description="Loading the live settings…" />
          <div className="space-y-6" aria-busy="true">
            <span className="sr-only">Loading the live settings…</span>
            {['h-56', 'h-44', 'h-48', 'h-80'].map(h => <Skeleton key={h} className={`${h} rounded-lg`} />)}
          </div>
        </div>
      </Container>
    );
  }

  if (status === 'error') {
    return (
      <Container size="wide" className="py-6 sm:py-8">
        <div className="max-w-3xl">
          <PageHeader title="Settings" description="Site details, payments, admin alerts and mobile app controls." />
          <LoadError title="Couldn’t load the live settings" onRetry={load}>
            {loadError} Editing is off until the current values load, so nothing on this device can overwrite them.
          </LoadError>
        </div>
      </Container>
    );
  }

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <div className="max-w-3xl">
        <PageHeader title="Settings" description="Site details, payments, admin alerts and mobile app controls." />

        {status === 'ready' && (
          <p className="-mt-3 mb-6 flex items-center gap-1.5 text-[13px] text-ink-3" role="status">
            <CheckCircle2 className="h-4 w-4 text-success-ink" aria-hidden="true" />
            Showing the live values from the server{updatedAt ? `, last saved ${relativeOr(updatedAt, 'at an unknown time')}` : ''}.
          </p>
        )}

        {status === 'empty' && (
          <InlineAlert tone="warning" icon={<AlertTriangle />} title="No saved settings on the server" className="mb-6">
            The server returned no stored settings. Nothing may have been saved yet, the site_settings table may not
            be set up, or the read may have failed on the server (the API reports all three the same way). The form
            shows the built-in defaults, not live values. Saving writes them as the live settings, including the
            mobile kill switches, so review every field, then confirm below.
          </InlineAlert>
        )}

        <div className="space-y-6">
          {/* Site settings */}
          <SectionCard title="Site settings" icon={<Globe />}>
            <div className="space-y-4">
              <Field id="settings-site-name" label="Site name">
                <Input
                  id="settings-site-name"
                  value={settings.siteName}
                  onChange={e => set('siteName', e.target.value)}
                />
              </Field>
              <Field id="settings-support-email" label="Support email">
                <Input
                  id="settings-support-email"
                  value={settings.supportEmail}
                  onChange={e => set('supportEmail', e.target.value)}
                  type="email"
                />
              </Field>
              <Field id="settings-jobs-per-page" label="Jobs per page" className="sm:max-w-[12rem]">
                <Select
                  id="settings-jobs-per-page"
                  value={settings.jobsPerPage}
                  onChange={e => set('jobsPerPage', e.target.value)}
                >
                  {[6, 9, 12, 18, 24].map(n => <option key={n} value={String(n)}>{n}</option>)}
                </Select>
              </Field>
            </div>
          </SectionCard>

          {/* Paystack settings */}
          <SectionCard title="Paystack" icon={<KeyRound />}>
            <div className="space-y-4">
              {[
                { label: 'Day Pass plan code',      key: 'PAYSTACK_DAILY_PLAN_CODE' },
                { label: 'Pro monthly plan code',   key: 'PAYSTACK_PRO_MONTHLY_PLAN_CODE' },
                { label: 'Pro annual plan code',    key: 'PAYSTACK_PRO_ANNUAL_PLAN_CODE' },
              ].map(item => (
                <Field key={item.key} id={`settings-${item.key}`} label={item.label}>
                  <Input
                    id={`settings-${item.key}`}
                    placeholder={`Set in Vercel env: ${item.key}`}
                    className="font-mono text-[13px]"
                    disabled
                  />
                </Field>
              ))}
              <InlineAlert tone="primary" icon={<Info />}>
                Paystack plan codes are set as environment variables in{' '}
                <a href="https://vercel.com/dashboard" target="_blank" rel="noopener" className="font-semibold underline underline-offset-2">Vercel Dashboard</a>
                {' '}→ Project → Settings → Environment Variables.
                Also set <code className="rounded bg-primary/10 px-1 font-mono text-[12px]">NEXT_PUBLIC_APP_URL</code> to your production URL.
              </InlineAlert>
            </div>
          </SectionCard>

          {/* Notifications */}
          <SectionCard title="Admin notifications" icon={<Bell />} bodyClassName="p-2">
            <div className="divide-y divide-line">
              {([
                { label: 'New user registration',  key: 'notifyNewUser'    },
                { label: 'New subscription',       key: 'notifyNewSub'     },
                { label: 'Payment failure',        key: 'notifyPayFail'    },
                { label: 'Daily job sync report',  key: 'notifyDailySync'  },
              ] as { label: string; key: keyof Settings }[]).map(item => (
                <label key={item.key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 transition-colors hover:bg-surface-2">
                  <input
                    type="checkbox"
                    checked={settings[item.key] as boolean}
                    onChange={e => set(item.key, e.target.checked)}
                    className={checkboxClass}
                  />
                  <span className="text-sm text-ink-2">{item.label}</span>
                </label>
              ))}
            </div>
          </SectionCard>

          {/* Mobile App */}
          <SectionCard title="Mobile app" icon={<Smartphone />}>
            <div className="space-y-5">
              {/* toggles */}
              <div className="-mx-2 divide-y divide-line">
                {([
                  { label: 'Maintenance mode', hint: 'Show a maintenance screen in the app and pause new sessions.', key: 'mobileMaintenance' },
                  { label: 'Allow new sign-ups', hint: 'Turn off to stop new account creation in the app.', key: 'allowSignups' },
                ] as { label: string; hint: string; key: keyof Settings }[]).map(item => (
                  <label key={item.key} className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-3 transition-colors hover:bg-surface-2">
                    <input
                      type="checkbox"
                      checked={settings[item.key] as boolean}
                      onChange={e => set(item.key, e.target.checked)}
                      className={`${checkboxClass} mt-0.5`}
                    />
                    <span>
                      <span className="block text-sm font-medium text-ink">{item.label}</span>
                      <span className="mt-0.5 block text-[13px] text-ink-3">{item.hint}</span>
                    </span>
                  </label>
                ))}
              </div>

              <Field id="settings-banner" label="Announcement banner">
                <Input
                  id="settings-banner"
                  value={settings.mobileBannerText}
                  onChange={e => set('mobileBannerText', e.target.value)}
                  placeholder="Optional message shown at the top of the app (leave blank to hide)"
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field id="settings-min-version" label="Min app version">
                  <Input
                    id="settings-min-version"
                    value={settings.mobileMinVersion}
                    onChange={e => set('mobileMinVersion', e.target.value)}
                    placeholder="e.g. 1.2.0"
                  />
                </Field>
                <Field id="settings-free-apply" label="Free apply / day">
                  <Input
                    id="settings-free-apply"
                    value={settings.mobileFreeApplyLimit}
                    onChange={e => set('mobileFreeApplyLimit', e.target.value.replace(/[^0-9]/g, ''))}
                    inputMode="numeric"
                    placeholder="10"
                    className="tabular"
                  />
                </Field>
                <Field id="settings-archive-days" label="Archive jobs after (days)">
                  <Input
                    id="settings-archive-days"
                    value={settings.jobArchiveDays}
                    onChange={e => set('jobArchiveDays', e.target.value.replace(/[^0-9]/g, ''))}
                    inputMode="numeric"
                    placeholder="45"
                    className="tabular"
                  />
                </Field>
              </div>
              <InlineAlert tone="primary" icon={<Info />}>
                These values are stored on the server for the mobile app. Maintenance, sign-ups and the banner take
                effect once an app build reads them. The free trial ({FREE_TRIAL_APPLICATIONS} applications in the
                first {FREE_TRIAL_DAYS} days) is set in code, so “Free apply / day” does not change it, and the job
                staleness sweep uses its own window, not “Archive jobs after”.
              </InlineAlert>
            </div>
          </SectionCard>

          <div className="flex flex-col gap-4 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
            {status === 'empty' && (
              <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-2 sm:mr-auto">
                <input type="checkbox" checked={ackDefaults} onChange={e => setAckDefaults(e.target.checked)}
                  className={`${checkboxClass} mt-0.5`} />
                <span>I’ve reviewed these values and want to save them as the live settings.</span>
              </label>
            )}
            <Button onClick={handleSave} disabled={!canSave} loading={saving} className="w-full sm:w-auto">
              {saving ? 'Saving…' : <><Save className="h-4 w-4" aria-hidden="true" /> Save settings</>}
            </Button>
          </div>
        </div>
      </div>
    </Container>
  );
}
