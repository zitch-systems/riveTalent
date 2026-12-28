'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Shield, Zap, User, Mail, Calendar, CreditCard,
  Briefcase, RefreshCw, Trash2, KeyRound, Save, AlertTriangle,
  Ban, CheckCircle as Unsuspend, RotateCw, Megaphone, UserX,
} from 'lucide-react';
import { useUIStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { Badge, Container, EmptyState, Skeleton } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { ApplicationsArt } from '@/components/brand/Illustrations';
import { LoadError, SectionCard, dateTimeOr, planName, relativeOr, validDate } from '../../_components/admin-ui';
import { confirmDialog } from '../../_components/confirm';

const PAID_TIME = {
  daily:      { label: 'a Day Pass',     period: '24 hours', button: 'Day Pass (24 hours)' },
  pro:        { label: 'a month of Pro', period: 'a month',  button: 'Pro (1 month)' },
  pro_annual: { label: 'a year of Pro',  period: 'a year',   button: 'Pro (1 year)' },
} as const;
type PlanChange = keyof typeof PAID_TIME | 'free';

const ROLE_LABEL: Record<string, string> = { user: 'User', agent: 'Agent (referral partner)', admin: 'Admin' };

const PLAN_TONE: Record<string, 'neutral' | 'primary' | 'success' | 'solid'> = { free: 'neutral', daily: 'primary', pro: 'success', admin: 'solid' };

function appStatusTone(status: string): 'primary' | 'warning' | 'success' | 'danger' | 'neutral' {
  const s = status.toLowerCase();
  if (s.startsWith('interview')) return 'warning';
  if (s === 'offer' || s === 'hired' || s === 'accepted') return 'success';
  if (s === 'rejected' || s === 'declined' || s === 'withdrawn') return 'danger';
  if (s === 'applied' || s === 'submitted') return 'primary';
  return 'neutral';
}

function subStatusTone(status: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (status === 'active') return 'success';
  if (status === 'past_due') return 'warning';
  if (status === 'expired') return 'danger';
  return 'neutral';
}

interface Profile {
  id: string; name: string | null; email: string;
  plan: string; plan_expires_at: string | null;
  role: string; created_at: string; updated_at: string;
  profile_completion: number | null;
  paystack_customer_code: string | null;
  paystack_subscription_code: string | null;
  suspended: boolean | null;
  suspended_at: string | null;
  suspended_reason: string | null;
  referral_code: string | null;
  referred_by: string | null;
  commission_rate: number | null;
}
interface Subscription {
  plan: string; billing: string; status: string;
  price: number | null; currency: string | null;
  current_period_start: string | null; current_period_end: string | null;
  created_at: string;
}
interface Application {
  id: string; job_title: string; company: string;
  status: string; applied_at: string;
}

/** What the member can use right now, in words. */
function accessText({ role, plan, plan_expires_at }: Profile): string {
  if (role === 'admin') return 'Full access, as an admin';
  if (plan === 'free') return 'Free';
  if (plan === 'admin') return 'Full access, from the old Admin plan';
  const end = validDate(plan_expires_at);
  if (!end) return plan === 'pro' ? 'Pro with no end date' : `${planName(plan)} with no end date, so it gives no access`;
  return `${planName(plan)} ${end > new Date() ? 'until' : 'ended'} ${end.toLocaleString()}`;
}

/** Call an admin route. A dropped connection comes back like any other error. */
async function send(url: string, method: string, body?: unknown): Promise<{ ok: boolean; data: any }> {
  try {
    const res = await fetch(url, {
      method,
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    return { ok: res.ok, data: await res.json().catch(() => ({})) };
  } catch {
    return { ok: false, data: { error: 'The server did not answer. Check your connection, then reload this page to see what was saved.' } };
  }
}

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { toast } = useUIStore();

  const [loading, setLoading] = useState(true);
  // Set when the request itself failed (network / 5xx), as opposed to a
  // genuinely missing user, so the page doesn't claim "User not found".
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);

  // Local form state for editing — kept separate so we can show a Save button
  // and the user can cancel before persisting.
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  // Agent commission cut (%). Kept as a string so the input can be cleared
  // while editing; coerced to a number on save.
  const [commissionRate, setCommissionRate] = useState('');
  const [saving, setSaving]   = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [confirmDelete, setConfirmDelete] = useState('');
  const [changingPlan, setChangingPlan] = useState<PlanChange | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setLoadError(null);
      let res: Response;
      try {
        res = await fetch(`/api/admin/users/${id}`);
      } catch {
        setLoadError('The users service did not answer.');
        setLoading(false);
        return;
      }
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        if (res.status !== 404) setLoadError(j.error ?? `The users service answered ${res.status}.`);
        else toast(j.error ?? 'Failed to load user', 'error');
        setLoading(false);
        return;
      }
      const data = await res.json();
      setProfile(data.profile);
      setSubscription(data.subscription);
      setApplications(data.applications ?? []);
      setName(data.profile.name ?? '');
      setRole(data.profile.role);
      setCommissionRate(String(data.profile.commission_rate ?? 0));
      setLoading(false);
    }
    if (id) load();
    // toast is a stable Zustand setter — included to satisfy
    // exhaustive-deps without changing re-run behaviour.
  }, [id, toast, reloadKey]);

  async function handleSave() {
    if (!profile) return;
    const patch: Record<string, string | number> = {};
    if (name !== (profile.name ?? '')) patch.name = name;
    if (role !== profile.role) patch.role = role;
    const rateNum = Number(commissionRate);
    const currentRate = Number(profile.commission_rate ?? 0);
    if (commissionRate.trim() !== '' && Number.isFinite(rateNum) && rateNum !== currentRate) {
      patch.commission_rate = rateNum;
    }
    if (Object.keys(patch).length === 0) { toast('Nothing to save', 'info'); return; }

    // A role change alters access (and role=admin grants the whole console),
    // so it is confirmed before anything is sent.
    if (patch.role !== undefined) {
      const ok = await confirmDialog({
        title: `Change the role of ${profile.email}?`,
        description: 'This takes effect immediately.',
        details: (
          <p className="rounded-md border border-line bg-surface-2 px-4 py-3">
            <span className="font-semibold text-ink">Role:</span> {ROLE_LABEL[profile.role] ?? profile.role} → {ROLE_LABEL[String(patch.role)] ?? patch.role}
          </p>
        ),
        confirmLabel: 'Save changes',
        tone: patch.role === 'admin' ? 'danger' : 'warning',
      });
      if (ok === null) return;
    }

    setSaving(true);
    const { ok: saved, data } = await send(`/api/admin/users/${id}`, 'PATCH', patch);
    setSaving(false);
    if (!saved) { toast(data.error ?? 'Save failed', 'error'); return; }
    toast('Saved', 'success');
    // Promoting to agent mints a referral_code server-side — fold it in so the
    // link renders without a reload.
    setProfile({ ...profile, ...patch, ...(data.referral_code ? { referral_code: data.referral_code } : {}) } as Profile);
  }

  async function handleReset() {
    setResetting(true);
    const { ok, data } = await send(`/api/admin/users/${id}/reset-password`, 'POST');
    setResetting(false);
    if (!ok) { toast(data.error ?? 'Reset failed', 'error'); return; }
    toast(`Recovery email sent to ${data.sent_to}`, 'success');
  }

  async function handleSuspend(nextSuspended: boolean) {
    if (!profile) return;
    const ok = await confirmDialog(nextSuspended ? {
      title: `Suspend ${profile.email}?`,
      description: 'They can still sign in and look around, but they lose paid access and can’t apply, use the AI tools or start a payment until you unsuspend them.',
      details: suspendReason.trim() ? <p><span className="font-semibold text-ink">Reason:</span> {suspendReason.trim()}</p> : undefined,
      confirmLabel: 'Suspend account',
      tone: 'warning',
    } : {
      title: `Unsuspend ${profile.email}?`,
      description: 'They regain full access straight away.',
      confirmLabel: 'Unsuspend',
      tone: 'primary',
    });
    if (ok === null) return;
    setSuspending(true);
    const body: any = { suspended: nextSuspended };
    if (nextSuspended && suspendReason.trim()) body.suspended_reason = suspendReason.trim();
    const { ok: done, data } = await send(`/api/admin/users/${id}`, 'PATCH', body);
    setSuspending(false);
    if (!done) { toast(data.error ?? 'Action failed', 'error'); return; }
    setProfile(p => p ? {
      ...p,
      suspended: nextSuspended,
      suspended_at: nextSuspended ? new Date().toISOString() : null,
      suspended_reason: nextSuspended ? (suspendReason.trim() || null) : null,
    } : p);
    if (!nextSuspended) setSuspendReason('');
    toast(nextSuspended ? 'User suspended' : 'User unsuspended', 'success');
  }

  async function changePlan(change: PlanChange) {
    if (!profile) return;
    const gift = change === 'free' ? null : PAID_TIME[change];
    const ok = await confirmDialog(gift ? {
      title: `Give ${profile.email} ${gift.label}?`,
      description: `This adds ${gift.period} to any paid time they still have. No payment is taken. The change is audit-logged.`,
      confirmLabel: `Give ${gift.label}`,
      tone: 'warning',
    } : {
      title: `End paid access for ${profile.email}?`,
      description: 'They move to Free now and lose any time they have left. No refund is sent. The change is audit-logged.',
      confirmLabel: 'End access now',
      tone: 'warning',
    });
    if (ok === null) return;
    setChangingPlan(change);
    const { ok: done, data } = change === 'free'
      ? await send(`/api/admin/users/${id}`, 'PATCH', { plan: 'free' })
      : await send(`/api/admin/users/${id}/restore-subscription`, 'POST', { plan: change });
    if (done) {
      const fresh = await send(`/api/admin/users/${id}`, 'GET');
      if (fresh.ok) {
        setProfile(fresh.data.profile);
        setSubscription(fresh.data.subscription);
      }
    }
    setChangingPlan(null);
    if (!done) { toast(data.error ?? 'The plan was not changed', 'error', 6000); return; }
    toast(change === 'free' ? 'Paid access ended' : `Done. Access until ${dateTimeOr(data.expires_at)}`, 'success', 6000);
  }

  async function handleDelete() {
    if (!profile || confirmDelete !== profile.email) {
      toast('Type the user\'s email to confirm', 'error');
      return;
    }
    setDeleting(true);
    const { ok, data } = await send(`/api/admin/users/${id}`, 'DELETE');
    if (!ok) {
      setDeleting(false);
      toast(data.error ?? 'Delete failed', 'error', 6000);
      return;
    }
    toast('User deleted', 'success');
    router.replace('/admin/users');
  }

  if (loading) return (
    <Container size="wide" className="space-y-6 py-6 sm:py-8" aria-busy="true">
      <Skeleton className="h-5 w-32" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 rounded-full" />
        <div className="space-y-2"><Skeleton className="h-7 w-56" /><Skeleton className="h-4 w-40" /></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-lg lg:col-span-2" />
        <Skeleton className="h-56 rounded-lg" />
      </div>
    </Container>
  );
  if (!profile && loadError) return (
    <Container size="wide" className="py-10 sm:py-16">
      <LoadError title="Couldn’t load this user" onRetry={() => setReloadKey(k => k + 1)}>
        {loadError} This doesn’t mean the account is gone.
      </LoadError>
      <Link href="/admin/users" className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'mt-4' })}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to users
      </Link>
    </Container>
  );
  if (!profile) return (
    <Container size="wide" className="py-10 sm:py-16">
      <EmptyState
        art={<span className="grid h-14 w-14 place-items-center rounded-full bg-surface-2 text-ink-3"><UserX className="h-6 w-6" aria-hidden="true" /></span>}
        title="User not found."
        description="The account may have been deleted, or the link is wrong."
        actions={
          <Link href="/admin/users" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to users
          </Link>
        }
      />
    </Container>
  );

  const dirty = name !== (profile.name ?? '') || role !== profile.role
    || (commissionRate.trim() !== '' && Number(commissionRate) !== Number(profile.commission_rate ?? 0));
  const referralBase = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <Link href="/admin/users"
        className="mb-4 inline-flex h-11 items-center gap-2 rounded-md text-[13px] font-medium text-ink-3 transition-colors hover:text-ink md:h-8">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to users
      </Link>

      {/* Header */}
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary-soft text-xl font-extrabold text-primary-soft-ink" aria-hidden="true">
          {(profile.name?.[0] ?? profile.email[0]).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[26px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[30px]">
            {profile.name || profile.email.split('@')[0]}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-ink-3">
            <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{profile.email}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {profile.suspended && <Badge tone="warning">Suspended</Badge>}
          <Badge tone={PLAN_TONE[profile.plan] ?? 'neutral'}>
            {profile.plan === 'admin' ? <Shield className="h-3 w-3" aria-hidden="true" /> :
             profile.plan !== 'free' ? <Zap className="h-3 w-3" aria-hidden="true" /> :
             <User className="h-3 w-3" aria-hidden="true" />}
            {planName(profile.plan)}
          </Badge>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* Profile + admin controls */}
          <SectionCard title="Profile">
            <div className="space-y-4">
              <Field id="user-name" label="Name">
                <Input id="user-name" value={name} onChange={e => setName(e.target.value)} placeholder="No name set" />
              </Field>

              <Field id="user-email" label="Email" hint="Email changes must be done via Supabase auth.">
                <Input id="user-email" value={profile.email} disabled aria-describedby="user-email-hint" />
              </Field>

              <Field id="user-role" label="Role">
                <Select id="user-role" value={role} onChange={e => setRole(e.target.value)}>
                  <option value="user">User</option>
                  <option value="agent">Agent (referral partner)</option>
                  <option value="admin">Admin</option>
                </Select>
              </Field>

              {/* Agent referral controls — shown when this user is (being made) an
                  agent. The commission rate is the % cut they earn on every
                  subscription their referrals pay for. */}
              {role === 'agent' && (
                <div className="space-y-4 rounded-md border border-primary/20 bg-primary-soft/60 p-4">
                  <div className="flex items-center gap-2 text-primary-soft-ink">
                    <Megaphone className="h-4 w-4" aria-hidden="true" />
                    <h3 className="text-sm font-bold">Agent / referral partner</h3>
                  </div>
                  <Field id="user-commission" label="Commission rate (%)"
                    hint="Percentage of each referred subscription payment paid to this agent. Starts at 0 until you set it.">
                    <Input
                      id="user-commission"
                      type="number" min={0} max={100} step="0.5"
                      value={commissionRate}
                      onChange={e => setCommissionRate(e.target.value)}
                      placeholder="0" aria-describedby="user-commission-hint"
                      className="tabular sm:max-w-[12rem]"
                    />
                  </Field>
                  {profile.referral_code ? (
                    <div>
                      <p className="mb-1.5 text-[13px] font-semibold text-ink-2">Referral link</p>
                      <code className="block break-all rounded-md border border-line bg-surface px-3 py-2 font-mono text-xs text-ink-2">
                        {referralBase}/r/{profile.referral_code}
                      </code>
                    </div>
                  ) : (
                    <p className="text-[13px] text-ink-3">
                      A referral link is generated automatically when you save this user as an agent.
                    </p>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-line pt-4 sm:flex-row sm:items-center">
                <Button onClick={handleSave} disabled={!dirty || saving} loading={saving} className="w-full sm:w-auto">
                  {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
                  Save changes
                </Button>
                <Button variant="secondary" onClick={handleReset} disabled={resetting} loading={resetting} className="w-full sm:w-auto">
                  {!resetting && <KeyRound className="h-4 w-4" aria-hidden="true" />}
                  Send password reset
                </Button>
              </div>
            </div>
          </SectionCard>

          {/* Subscription */}
          <SectionCard title="Subscription" icon={<CreditCard />} iconTone="primary">
            {subscription ? (
              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:grid-cols-3">
                <Meta label="Plan"           value={subscription.plan} capitalize />
                <Meta label="Billing"        value={subscription.billing} capitalize />
                <Meta label="Status"         value={<Badge tone={subStatusTone(subscription.status)} size="sm" className="capitalize">{subscription.status}</Badge>} />
                <Meta label="Price"          value={subscription.price ? `${subscription.currency ?? '₦'}${subscription.price.toLocaleString()}` : '—'} />
                <Meta label="Period start"   value={validDate(subscription.current_period_start)?.toLocaleDateString() ?? '—'} />
                <Meta label="Period end"     value={validDate(subscription.current_period_end)?.toLocaleDateString() ?? '—'} />
              </dl>
            ) : (
              <p className="text-sm text-ink-3">No subscription on record.</p>
            )}

            {/* Everything an admin can do to paid access. Each one sets the plan,
                its end date and the subscription record together. */}
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[13px] text-ink-3">
                Access now: <span className="font-semibold text-ink">{accessText(profile)}</span>
              </p>
              {profile.role !== 'admin' && (
                <>
                  <p className="mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                    <RotateCw className="h-3.5 w-3.5 text-ink-4" aria-hidden="true" /> Give paid time
                  </p>
                  <p className="mb-3 mt-0.5 text-[13px] text-ink-3">
                    For a payment that didn’t register, or a free gift. It’s added to any time they have left.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(['daily', 'pro', 'pro_annual'] as const).map(change => (
                      <Button key={change} variant="secondary" size="sm" onClick={() => changePlan(change)}
                        disabled={changingPlan !== null} loading={changingPlan === change} className="h-11 md:h-9">
                        {changingPlan !== change && <Zap className="h-4 w-4 text-primary-ink" aria-hidden="true" />}
                        {PAID_TIME[change].button}
                      </Button>
                    ))}
                    {profile.plan !== 'free' && (
                      <Button variant="secondary" size="sm" onClick={() => changePlan('free')}
                        disabled={changingPlan !== null} loading={changingPlan === 'free'} className="h-11 md:h-9">
                        {changingPlan !== 'free' && <Ban className="h-4 w-4 text-warning-ink" aria-hidden="true" />}
                        End access now
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>
          </SectionCard>

          {/* Applications */}
          <SectionCard title={`Recent applications (${applications.length})`} icon={<Briefcase />} iconTone="primary"
            bodyClassName={applications.length === 0 ? undefined : 'p-0'}>
            {applications.length === 0 ? (
              <EmptyState compact art={<ApplicationsArt className="h-20" />} title="No applications yet."
                description="Jobs this user applies to will be listed here." />
            ) : (
              <ul className="divide-y divide-line">
                {applications.map(app => (
                  <li key={app.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{app.job_title}</p>
                      <p className="truncate text-xs text-ink-4">{app.company} · {relativeOr(app.applied_at, 'date unknown')}</p>
                    </div>
                    <Badge tone={appStatusTone(app.status)} size="sm" className="capitalize">
                      {app.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="min-w-0 space-y-6">
          {/* Meta sidebar */}
          <SectionCard title="Account">
            <dl className="space-y-4">
              <Meta icon={<Calendar className="h-3.5 w-3.5" />} label="Joined" value={<span title={dateTimeOr(profile.created_at)}>{relativeOr(profile.created_at, '—')}</span>} />
              <Meta icon={<RefreshCw className="h-3.5 w-3.5" />} label="Updated" value={relativeOr(profile.updated_at, '—')} />
              <Meta icon={<User className="h-3.5 w-3.5" />} label="Profile completion" value={typeof profile.profile_completion === 'number' ? `${profile.profile_completion}%` : '—'} />
              {profile.paystack_customer_code && (
                <Meta icon={<CreditCard className="h-3.5 w-3.5" />} label="Paystack customer" value={profile.paystack_customer_code} mono />
              )}
            </dl>
          </SectionCard>

          {/* Suspension */}
          <SectionCard
            title={
              <span className="flex items-center gap-2">
                Account status
                {profile.suspended && <Badge tone="warning" size="sm">Suspended</Badge>}
              </span>
            }
            icon={<Ban />}
            iconTone={profile.suspended ? 'warning' : 'neutral'}
            className={cn(profile.suspended && 'border-warning/40')}
          >
            {profile.suspended ? (
              <>
                <p className="mb-4 text-[13px] text-ink-3">
                  Suspended {relativeOr(profile.suspended_at, '')}
                  {profile.suspended_reason && (
                    <> — <span className="italic">&ldquo;{profile.suspended_reason}&rdquo;</span></>
                  )}
                </p>
                <Button onClick={() => handleSuspend(false)} disabled={suspending} loading={suspending} className="w-full sm:w-auto">
                  {!suspending && <Unsuspend className="h-4 w-4" aria-hidden="true" />}
                  Unsuspend
                </Button>
              </>
            ) : (
              <>
                <p className="mb-4 text-[13px] text-ink-3">
                  Suspended users can still sign in and look around, but they lose paid access and can’t apply, use the AI tools or start a payment.
                </p>
                <Field id="user-suspend-reason" label="Reason" optional>
                  <Input id="user-suspend-reason" value={suspendReason} onChange={e => setSuspendReason(e.target.value)}
                    placeholder="Optional reason (shown in audit log)" maxLength={500} />
                </Field>
                <Button variant="secondary" onClick={() => handleSuspend(true)} disabled={suspending} loading={suspending}
                  className="mt-4 w-full sm:w-auto">
                  {!suspending && <Ban className="h-4 w-4 text-warning-ink" aria-hidden="true" />}
                  Suspend account
                </Button>
              </>
            )}
          </SectionCard>

          {/* Danger zone */}
          <SectionCard
            title={<span className="text-danger-ink">Danger zone</span>}
            icon={<AlertTriangle />}
            iconTone="danger"
            className="border-danger/30"
          >
            <p className="mb-4 text-[13px] text-ink-3">
              Deleting removes the account with its CV, photo, applications, saved jobs and subscription record. It can’t be undone.
            </p>
            <Field id="user-confirm-delete" label="Type the user’s email to confirm">
              <Input id="user-confirm-delete" value={confirmDelete} onChange={e => setConfirmDelete(e.target.value)}
                placeholder={`Type "${profile.email}" to confirm`} />
            </Field>
            <Button variant="danger" onClick={handleDelete}
              disabled={deleting || confirmDelete !== profile.email} loading={deleting}
              className="mt-4 w-full">
              {!deleting && <Trash2 className="h-4 w-4" aria-hidden="true" />}
              Delete user
            </Button>
          </SectionCard>
        </div>
      </div>
    </Container>
  );
}

function Meta({ icon, label, value, mono, capitalize }: { icon?: React.ReactNode; label: string; value: React.ReactNode; mono?: boolean; capitalize?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="mb-1 flex items-center gap-1.5 text-xs font-medium text-ink-3">
        {icon && <span className="text-ink-4" aria-hidden="true">{icon}</span>}{label}
      </dt>
      <dd className={cn('truncate text-sm font-medium text-ink', capitalize && 'capitalize', mono && 'font-mono text-[13px]')}>{value}</dd>
    </div>
  );
}
