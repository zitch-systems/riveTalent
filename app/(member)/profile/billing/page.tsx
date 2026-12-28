'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  CreditCard, Calendar, XCircle, TriangleAlert, ArrowLeft, Trash2, Zap, Bell, Clock, ShieldCheck, RotateCw,
  type LucideIcon,
} from 'lucide-react';
import { signOutAndLeave } from '@/lib/auth/sign-out';
import { useMemberGate } from '@/lib/member/use-member-gate';
import { useAuthStore, useUIStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { PLAN_PRICE } from '@/lib/plan-display';
import { Container, PageHeader, Card, Badge, EmptyState, IconBadge, Skeleton } from '@/components/ui/primitives';
import { UnlinkedArt } from '@/components/brand/Illustrations';
import { Button, buttonVariants, Spinner } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';

interface Subscription {
  plan: string; billing: string; status: string;
  price: number | null; currency: string | null;
  current_period_start: string | null; current_period_end: string | null;
  created_at: string;
}

// Subscription status values (see the subscriptions table check constraint).
const STATUS: Record<string, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  active:         { label: 'Active',         tone: 'success' },
  cancelled:      { label: 'Cancelled',      tone: 'warning' },
  past_due:       { label: 'Past due',       tone: 'warning' },
  payment_failed: { label: 'Payment failed', tone: 'danger' },
  expired:        { label: 'Expired',        tone: 'neutral' },
};

const BILLING: Record<string, string> = {
  daily:    'One-time, 24 hours',
  monthly:  'Monthly',
  annually: 'Annually',
};

const humanise = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ') : '—';

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** With the time, for a Day Pass: the date alone leaves out whether it ends this morning or tonight. */
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const focusRing =
  'rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas';

/**
 * One request to our own API. Throws a message that can be shown as it is,
 * also when the connection drops or a gateway answers with an error page.
 */
async function request(path: string, init: RequestInit | undefined, failed: string): Promise<any> {
  let res: Response;
  try {
    res = await fetch(path, { signal: AbortSignal.timeout(20_000), ...init });
  } catch {
    throw new Error(`${failed} Check your connection and try again.`);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? `${failed} Please try again.`);
  return data;
}

export default function BillingPage() {
  const { ready } = useMemberGate();
  const user = useAuthStore(s => s.user);
  const { toast } = useUIStore();

  const [subscription, setSub]      = useState<Subscription | null>(null);
  const [emailPrefs, setEmailPrefs] = useState<Record<string, boolean> | null>(null);
  const [load, setLoad]             = useState<'loading' | 'ready' | 'failed'>('loading');
  const [cancelling, setCancelling] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [deleting,   setDeleting]   = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [savingPref, setSavingPref] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [billing, prefs] = await Promise.all([
        request('/api/profile/billing', undefined, 'Could not load your billing details.'),
        request('/api/profile/email-prefs', undefined, 'Could not load your email choices.'),
      ]);
      setSub(billing.subscription);
      setEmailPrefs(prefs.prefs);
      setLoad('ready');
    } catch {
      setLoad('failed');
    }
  }, []);

  useEffect(() => { if (ready) void loadAll(); }, [ready, loadAll]);

  // Emails link to #emails here. That part of the page did not exist yet when
  // the browser looked for it.
  useEffect(() => {
    if (load === 'ready' && window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [load]);

  async function togglePref(key: string, value: boolean) {
    if (!emailPrefs) return;
    setSavingPref(key);
    const prev = emailPrefs;
    // Optimistic update so the checkbox flips instantly; revert on error.
    setEmailPrefs({ ...emailPrefs, [key]: value });
    try {
      await request('/api/profile/email-prefs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: value }),
      }, 'Your choice was not saved.');
    } catch (err: any) {
      setEmailPrefs(prev);
      toast(err.message, 'error');
    } finally {
      setSavingPref(null);
    }
  }

  async function handleCancel() {
    setCancelling(true);
    try {
      const data = await request('/api/profile/cancel-subscription', { method: 'POST' }, 'Your subscription was not cancelled.');
      setShowCancel(false);
      // Cancelling is "soft": the plan stays until the end of the period, so
      // user.plan (the header badge) does not change here.
      setSub(s => s ? { ...s, status: 'cancelled' } : s);
      toast(
        data.access_until
          ? `Cancelled. You keep access until ${fmtDate(data.access_until)}.`
          : 'Subscription cancelled.',
        'success', 6000,
      );
    } catch (err: any) {
      toast(err.message, 'error', 6000);
    } finally {
      setCancelling(false);
    }
  }

  async function handleDelete() {
    if (deleteConfirm !== 'DELETE') {
      toast('Type DELETE to confirm', 'error');
      return;
    }
    setDeleting(true);
    try {
      await request('/api/profile/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: 'DELETE' }),
        signal: AbortSignal.timeout(60_000), // it also deletes files and stops any Paystack subscription
      }, 'We could not confirm that your account was deleted.');
      await signOutAndLeave('/?account=deleted', { forgetDrafts: true });
    } catch (err: any) {
      toast(err.message, 'error', 8000);
      setDeleting(false);
    }
  }

  if (!ready || load === 'loading') return (
    <Container size="narrow" className="py-6 sm:py-8 lg:py-10">
      <span className="sr-only" role="status">Loading billing…</span>
      <Skeleton className="h-5 w-32" />
      <Skeleton className="mt-6 h-8 w-40" />
      <Skeleton className="mt-3 h-5 w-72 max-w-full" />
      <Skeleton className="mt-8 h-52 rounded-lg" />
      <Skeleton className="mt-5 h-72 rounded-lg" />
    </Container>
  );

  if (load === 'failed') return (
    <Container size="narrow" className="py-6 sm:py-8 lg:py-10">
      <PageHeader title="Billing" />
      <Card padding="none">
        <EmptyState
          headingLevel="h2"
          art={<UnlinkedArt />}
          title="Couldn’t load your billing details"
          description="The server didn’t answer. Your plan has not changed."
          actions={
            <Button onClick={() => { setLoad('loading'); void loadAll(); }}>
              <RotateCw className="h-4 w-4" aria-hidden="true" /> Try again
            </Button>
          }
        />
      </Card>
    </Container>
  );

  const planLabel =
    user?.plan === 'pro'   ? 'Pro' :
    user?.plan === 'daily' ? 'Day Pass' :
    user?.plan === 'admin' ? 'Admin' :
                             'Free';

  const PlanIcon: LucideIcon =
    user?.plan === 'pro'   ? Zap :
    user?.plan === 'daily' ? Clock :
    user?.plan === 'admin' ? ShieldCheck :
                             CreditCard;

  const fmtMoney = (amt: number | null, cur: string | null) =>
    amt == null ? '—' : `${cur === 'NGN' || !cur ? '₦' : cur + ' '}${amt.toLocaleString()}`;

  // Plans are one-time charges for a fixed term (see
  // app/api/paystack/initialize), so the end date is never a renewal date.
  // The wording also holds for an older recurring Paystack subscription.
  const periodEndLabel = subscription?.status === 'expired' ? 'Ended' : 'Access until';

  // A Day Pass ends on its own: it gets a note instead of the cancel card.
  const isDayPass = subscription?.billing === 'daily';

  return (
    <Container size="narrow" className="py-6 sm:py-8 lg:py-10">
      <Link
        href="/profile"
        className={cn('-ml-1 mb-4 inline-flex min-h-11 items-center gap-2 px-1 text-sm font-semibold text-ink-3 transition-colors hover:text-ink', focusRing)}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to profile
      </Link>

      <PageHeader title="Billing" description="Manage your plan, billing, and account." />

      <div className="space-y-5">
        {/* Current plan */}
        <Card padding="none" className="overflow-hidden">
          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex min-w-0 items-start gap-4">
              <IconBadge tone={user?.plan === 'admin' ? 'navy' : user?.plan === 'free' || !user?.plan ? 'neutral' : 'primary'} size="lg">
                <PlanIcon />
              </IconBadge>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-ink-3">Current plan</p>
                <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-ink">{planLabel}</p>
                {subscription?.current_period_end && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-3">
                    <Calendar className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
                    {periodEndLabel} {(isDayPass ? fmtDateTime : fmtDate)(subscription.current_period_end)}
                  </p>
                )}
                {user?.plan === 'free' && !subscription && (
                  <p className="mt-1.5 text-sm text-ink-3">
                    Plans start at {PLAN_PRICE.dayPass} for apply links and contact emails.
                  </p>
                )}
              </div>
            </div>
            {user?.plan === 'free' && (
              <Link href="/pricing" className={cn(buttonVariants({ variant: 'primary' }), 'w-full sm:w-auto')}>
                <Zap className="h-4 w-4" aria-hidden="true" /> Upgrade
              </Link>
            )}
          </div>

          {subscription && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-t border-line bg-surface-2/60 px-5 py-5 sm:grid-cols-4 sm:px-6">
              <Meta label="Billing" value={BILLING[subscription.billing] ?? humanise(subscription.billing)} />
              <Meta label="Price"   value={<span className="tabular">{fmtMoney(subscription.price, subscription.currency)}</span>} />
              <Meta label="Status"  value={<StatusBadge status={subscription.status} />} />
              <Meta label="Started" value={fmtDate(subscription.created_at)} />
            </dl>
          )}
        </Card>

        {/* Active Day Pass: nothing to cancel */}
        {subscription && subscription.status === 'active' && isDayPass && (
          <Card>
            <SectionTitle icon={<Clock />} title="Your Day Pass">
              {subscription.current_period_end
                ? <>Your Day Pass ends on its own on {fmtDateTime(subscription.current_period_end)}. Nothing to cancel.</>
                : <>Your Day Pass ends on its own 24 hours after purchase. Nothing to cancel.</>}
            </SectionTitle>
          </Card>
        )}

        {/* Active subscription: manage */}
        {subscription && subscription.status === 'active' && !isDayPass && (
          <Card>
            <SectionTitle icon={<CreditCard />} title="Manage subscription">
              Plans bought today never renew. If yours is an older recurring subscription, cancelling stops future charges. Either way, you keep access until the end of your current period.
            </SectionTitle>
            {!showCancel ? (
              <Button
                variant="secondary"
                className="mt-5 w-full text-danger-ink hover:border-danger/40 hover:bg-danger-soft sm:w-auto"
                onClick={() => setShowCancel(true)}
              >
                Cancel subscription
              </Button>
            ) : (
              <div className="mt-5 flex flex-col gap-3 rounded-md border border-danger/25 bg-danger-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-semibold text-danger-ink">Are you sure?</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" onClick={handleCancel} disabled={cancelling} loading={cancelling} className="flex-1 sm:flex-none">
                    {!cancelling && <XCircle className="h-4 w-4" aria-hidden="true" />}
                    Yes, cancel
                  </Button>
                  <Button variant="secondary" onClick={() => setShowCancel(false)} disabled={cancelling} className="flex-1 sm:flex-none">
                    Keep it
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {subscription?.status === 'cancelled' && (
          <div className="flex flex-col gap-4 rounded-lg border border-warning/30 bg-warning-soft p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex gap-3">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning-ink" aria-hidden="true" />
              <p className="text-sm leading-relaxed text-ink-2">
                <span className="font-semibold text-ink">Subscription cancelled.</span>{' '}
                {subscription.current_period_end
                  ? <>You keep access until {fmtDate(subscription.current_period_end)}.</>
                  : <>You keep access until the end of your current period.</>}
              </p>
            </div>
            <Link href="/pricing" className={cn(buttonVariants({ variant: 'primary' }), 'w-full shrink-0 sm:w-auto')}>
              See plans
            </Link>
          </div>
        )}

        {/* Email preferences */}
        {emailPrefs && (
          <Card id="emails" className="scroll-mt-24">
            <SectionTitle icon={<Bell />} title="Email notifications">
              Choose what we email you. Billing receipts always send — they&rsquo;re required by Paystack.
            </SectionTitle>
            <div className="mt-5 divide-y divide-line overflow-hidden rounded-md border border-line">
              {([
                { key: 'job_alerts',      label: 'Job alerts',      desc: 'Personalised job matches & saved-search digests.' },
                { key: 'product_updates', label: 'Product updates', desc: 'New features, ATS adapters, big improvements.' },
                { key: 'marketing',       label: 'Marketing',       desc: 'Tips, founder notes, occasional promos.' },
                { key: 'billing',         label: 'Billing & receipts', desc: 'Required transactional emails (always on).' },
              ] as const).map(row => {
                const checked = emailPrefs[row.key] ?? true;
                const forced  = row.key === 'billing'; // can't turn off receipts
                return (
                  <label
                    key={row.key}
                    className={cn(
                      'flex items-start gap-3.5 px-4 py-3.5 transition-colors',
                      forced ? 'cursor-default bg-surface-2/50' : 'cursor-pointer hover:bg-surface-2',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={forced ? true : checked}
                      disabled={forced || savingPref === row.key}
                      onChange={e => !forced && togglePref(row.key, e.target.checked)}
                      className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-[6px] border-2 border-line-control bg-surface text-primary transition-colors checked:bg-primary focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface disabled:cursor-not-allowed disabled:opacity-60 dark:bg-surface-2 dark:checked:bg-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink">{row.label}</p>
                      <p className="mt-0.5 text-[13px] leading-snug text-ink-3">{row.desc}</p>
                    </div>
                    {savingPref === row.key && (
                      <Spinner className="mt-0.5 text-ink-4" />
                    )}
                  </label>
                );
              })}
            </div>
          </Card>
        )}

        {/* Delete account */}
        <Card id="danger" className="scroll-mt-24 border-danger/30">
          <SectionTitle icon={<Trash2 />} title="Delete account" tone="danger">
            Permanently wipes your profile, uploaded CV and photos, applications, saved jobs, and subscription. Cannot be undone.
          </SectionTitle>

          {!showDelete ? (
            <Button
              variant="secondary"
              className="mt-5 w-full text-danger-ink hover:border-danger/40 hover:bg-danger-soft sm:w-auto"
              onClick={() => setShowDelete(true)}
            >
              Delete my account
            </Button>
          ) : (
            <div className="mt-5 space-y-3 rounded-md border border-danger/25 bg-danger-soft p-4">
              <div>
                <Label htmlFor="delete-account-confirm" className="text-danger-ink">
                  Type DELETE to permanently delete your account
                </Label>
                <Input
                  id="delete-account-confirm"
                  value={deleteConfirm}
                  onChange={e => setDeleteConfirm(e.target.value)}
                  placeholder='Type "DELETE" to confirm'
                  className="max-w-sm"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  onClick={handleDelete}
                  disabled={deleting || deleteConfirm !== 'DELETE'}
                  loading={deleting}
                  className="flex-1 sm:flex-none"
                >
                  {!deleting && <Trash2 className="h-4 w-4" aria-hidden="true" />}
                  Permanently delete
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => { setShowDelete(false); setDeleteConfirm(''); }}
                  disabled={deleting}
                  className="flex-1 sm:flex-none"
                >
                  Nevermind
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </Container>
  );
}

function SectionTitle({ icon, title, tone = 'neutral', children }: {
  icon: ReactNode; title: string; tone?: 'neutral' | 'danger'; children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <IconBadge tone={tone} size="sm">{icon}</IconBadge>
      <div className="min-w-0">
        <h2 className={cn('text-base font-bold tracking-[-0.01em]', tone === 'danger' ? 'text-danger-ink' : 'text-ink')}>{title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-3">{children}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] ?? { label: humanise(status), tone: 'neutral' as const };
  return (
    <Badge tone={s.tone}>
      <span
        aria-hidden="true"
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          s.tone === 'success' ? 'bg-success' : s.tone === 'warning' ? 'bg-warning' : s.tone === 'danger' ? 'bg-danger' : 'bg-ink-4',
        )}
      />
      {s.label}
    </Badge>
  );
}

function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] font-medium text-ink-3">{label}</dt>
      <dd className="mt-1 truncate text-sm font-semibold text-ink">{value}</dd>
    </div>
  );
}
