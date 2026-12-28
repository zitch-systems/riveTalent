'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import {
  User, Mail, Save, Zap, Shield, LogOut, Upload, FileText, FileCheck2, CircleCheck,
  CircleAlert, Sparkles, Settings, CreditCard, Bell, Trash2, Moon, Sun, Lock,
  ArrowRight, ChevronRight, ExternalLink, ClipboardList, LifeBuoy, ShieldAlert,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore, useUIStore } from '@/lib/store';
import { resolveRole } from '@/lib/auth/redirect';
import { resolvePlan } from '@/lib/auth/plan';
import { cn } from '@/lib/utils';
import { PLAN_PRICE } from '@/lib/plan-display';
import { VerifyEmailBanner } from '@/components/auth/VerifyEmailBanner';
import { AIBadge, Badge, Card, IconBadge, MatchRing, PageHeader, Skeleton } from '@/components/ui/primitives';
import { Button, Spinner, buttonVariants } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { GroupLabel, MemberPage, MemberPanel, SessionFallback } from '@/components/member/ui';

// Profile page — anti-glitch pattern:
//   * Initial load uses /api/profile which already enumerates safe columns,
//     computes effective plan from plan_expires_at, and upgrades hardcoded
//     admins. One source of truth.
//   * On 401 from /api/profile, redirect to /login. On any other failure,
//     fall through to a skeleton built from persisted Zustand so the page
//     is never blank and the user is never forcibly logged out by a
//     transient network blip.
//   * Logout uses the auth store's logout() which is the single
//     authoritative cleanup path.

function ProfileContent() {
  const router   = useRouter();
  const supabase = createClient();
  const { user, setUser, isPro } = useAuthStore();
  const logoutStore = useAuthStore(s => s.logout);
  const { toast } = useUIStore();
  const fileRef  = useRef<HTMLInputElement>(null);
  // Theme lives here since /settings merged into this page. next-themes is
  // the same mechanism Header/MemberShell use; `mounted` gates the label so
  // the SSR pass (which can't know the stored theme) matches first paint.
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Lazy-init from the persisted user so the name baseline matches on the
  // first painted frame of a warm-cache navigation (Zustand is already
  // rehydrated by AuthSyncProvider). Without this, `name` starts '' while
  // user.name is "John", which briefly reads as an unsaved edit and lights up
  // the "Unsaved changes" hint / AI-card Save button until /api/profile
  // resolves. The async load below still reconciles to the server value.
  const [name,       setName]       = useState(() => useAuthStore.getState().user?.name ?? '');
  // Initial loading state is based on whether Zustand already has the user
  // from the last session. If we do, render the page immediately with the
  // persisted data and refresh in the background — never block first paint
  // on a network round-trip. If we don't, briefly show a skeleton while
  // the load runs.
  const [loading,    setLoading]    = useState(() => !useAuthStore.getState().user);
  const [saving,     setSaving]     = useState(false);
  const [uploading,  setUploading]  = useState(false);
  const [cvUrl,      setCvUrl]      = useState<string | null>(null);
  const [profileCompletion, setProfileCompletion] = useState<number>(20);

  const [cvText, setCvText]       = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview]       = useState<any>(null);
  // Last-saved baselines for target role + CV text so we can tell whether the
  // form has unsaved edits (name's baseline is the store's user.name). These
  // used to be write-only React state that was silently dropped on every
  // reload — now they load from and persist to the profile.
  const [savedTargetRole, setSavedTargetRole] = useState('');
  const [savedCvText, setSavedCvText]         = useState('');

  useEffect(() => {
    let cancelled = false;
    // HARD failsafe: render after 10s no matter what. If anything inside
    // load() throws or hangs (including the CV signed-URL fetch that has
    // no timeout), this ensures the skeleton clears.
    const failsafe = setTimeout(() => { if (!cancelled) setLoading(false); }, 10000);
    async function load() {
      let profile: any = null;
      let unauthorized = false;
      try {
        const ctrl = new AbortController();
        const timeout = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch('/api/profile', { signal: ctrl.signal });
        clearTimeout(timeout);
        if (res.status === 401) unauthorized = true;
        else if (res.ok) {
          const json = await res.json();
          profile = json.profile ?? null;
        }
      } catch {}
      if (cancelled) return;

      if (unauthorized) {
        router.replace('/login?next=/profile');
        return;
      }

      // Use profile.id / profile.email directly — /api/profile already
      // includes those in SAFE_PROFILE_COLS. Skip supabase.auth.getUser()
      // which can stall indefinitely on throttled functions and leave
      // the page stuck on the loading skeleton (no timeout on that call).
      // Persisted Zustand is the fallback when /api/profile didn't return.
      const persisted = useAuthStore.getState().user;
      const authUser: { id: string; email?: string | null } | null =
        profile
          ? { id: profile.id, email: profile.email }
          : persisted
          ? { id: persisted.id, email: persisted.email }
          : null;

      if (profile && authUser) {
        const role = resolveRole({ profileRole: profile.role, email: authUser.email });
        // Defense in depth: even though /api/profile applies effectivePlan
        // server-side, mirror the persisted-plan guard everywhere so a
        // transient server-side race that returns plan='free' with a
        // future plan_expires_at can't downgrade an already-paid user.
        const plan = resolvePlan({
          role,
          dbPlan: profile.plan,
          planExpiresAt: profile.plan_expires_at,
          currentClientPlan: useAuthStore.getState().user?.plan,
        });
        setUser({
          id: authUser.id,
          email: authUser.email!,
          name: profile.name ?? '',
          plan,
          role,
          joinedAt: profile.created_at,
          profileCompletion: profile.profile_completion ?? 20,
        });
        setName(profile.name ?? '');
        setProfileCompletion(profile.profile_completion ?? 20);
        // Hydrate the persisted profile-content fields + their baselines so
        // Target Role / Your CV Text survive navigation instead of resetting.
        setTargetRole(profile.target_role ?? '');
        setCvText(profile.cv_text ?? '');
        setSavedTargetRole(profile.target_role ?? '');
        setSavedCvText(profile.cv_text ?? '');

        // Fetch CV signed URL if profile has a cv_url path. /api/cv mints
        // a short-lived signed URL each call so the link in <a href> stays
        // valid for the page's lifetime without exposing the storage path.
        if (profile.cv_url) {
          try {
            const cvRes = await fetch('/api/cv');
            if (cvRes.ok) {
              const { url } = await cvRes.json();
              if (!cancelled) setCvUrl(url ?? null);
            }
          } catch {}
        }
      } else if (authUser && !useAuthStore.getState().user) {
        // /api/profile failed (network) AND there's no persisted user.
        // Render a skeleton from authUser so the page isn't blank.
        // Existing persisted state takes precedence when it exists.
        setUser({
          id: authUser.id,
          email: authUser.email!,
          name: authUser.email!.split('@')[0],
          plan: 'free',
          role: resolveRole({ profileRole: null, email: authUser.email }),
          joinedAt: new Date().toISOString(),
          profileCompletion: 20,
        });
        setName(authUser.email!.split('@')[0]);
      }
    }
    // Wrapped in a try/finally so setLoading(false) ALWAYS fires, even
    // if load() throws unexpectedly (e.g., a sync error from setUser).
    (async () => {
      try { await load(); } finally { if (!cancelled) setLoading(false); }
    })();
    return () => { cancelled = true; clearTimeout(failsafe); };
  }, []);

  // Single save path for every editable profile field (name + target role +
  // CV text). Goes through PATCH /api/profile because migration_v9 lets the
  // browser-side client write only `name` — target_role + cv_text must be
  // written server-side with the service-role client. Both the "Save changes"
  // button and the AI-review-card "Save" button call this, so the two inputs
  // that previously vanished on reload now actually persist.
  async function saveProfile() {
    if (!user) return;
    const trimmedName = name.trim();
    if (!trimmedName) { toast('Name cannot be empty', 'error'); return; }

    // Send only the fields that actually changed.
    const patch: Record<string, string> = {};
    if (trimmedName !== (user.name ?? '').trim()) patch.name = trimmedName;
    if (targetRole.trim() !== savedTargetRole.trim()) patch.target_role = targetRole.trim();
    if (cvText !== savedCvText) patch.cv_text = cvText;

    if (Object.keys(patch).length === 0) { toast('No changes to save', 'info'); return; }

    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to save changes');

      const p = data.profile;
      if (p) {
        // Authoritative sync from the server response (includes the freshly
        // recomputed completion %).
        setUser({
          ...user,
          name: p.name ?? trimmedName,
          profileCompletion: p.profile_completion ?? user.profileCompletion,
        });
        setName(p.name ?? trimmedName);
        setTargetRole(p.target_role ?? '');
        setCvText(p.cv_text ?? '');
        setSavedTargetRole(p.target_role ?? '');
        setSavedCvText(p.cv_text ?? '');
        if (typeof p.profile_completion === 'number') setProfileCompletion(p.profile_completion);
      } else {
        // Defensive: a 200 without a profile body shouldn't happen (the route
        // always returns { profile } on success), but sync optimistically from
        // what we sent rather than leaving the baselines stale.
        setUser({ ...user, name: trimmedName });
        setSavedTargetRole(targetRole.trim());
        setSavedCvText(cvText);
      }
      toast('Profile saved', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Failed to save changes', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await saveProfile();
  }

  async function handleCvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('CV exceeds 5MB. Please compress it first.', 'error');
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append('cv', file);
      const res = await fetch('/api/cv', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error ?? 'Upload failed');
      setCvUrl(data.url);
      setProfileCompletion(prev => Math.max(prev, 80));
      toast('CV uploaded', 'success');
    } catch (err: any) {
      toast(err?.message ?? 'Upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function handleReview() {
    if (cvText.trim().length < 50) { toast('Paste at least 50 characters of your CV', 'error'); return; }
    setReviewing(true); setReview(null);
    try {
      const r = await fetch('/api/ai/cv-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cv: cvText.trim(), role: targetRole.trim() || 'Remote' }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Review failed');
      setReview(j.review);
    } catch (err: any) {
      toast(err.message ?? 'Review failed', 'error');
    } finally {
      setReviewing(false);
    }
  }

  async function handleLogout() {
    // Single authoritative cleanup path — store.logout() wipes Zustand
    // (rj44-auth) and jobs store (rj44-jobs). We also clear any leftover
    // sb-* / supabase* keys here as belt-and-braces in case Supabase JS
    // didn't clean up (older versions leak across signout).
    logoutStore();
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('sb-') || k.startsWith('supabase')) {
          localStorage.removeItem(k);
        }
      });
    } catch {}
    try { await supabase.auth.signOut(); } catch {}
    window.location.replace('/');
  }

  // `!mounted`: the server renders the skeleton (no user yet), so the first
  // client render must too, or hydration fails and the tree re-renders.
  if (loading || !mounted) return <ProfileSkeleton />;
  // Defensive fallback: if `user` is null here we hit a transient auth
  // state that loadSession returned from. Render a clear prompt instead
  // of `return null` (which presented as a blank "profile not loading"
  // page to users). SessionFallback offers Reload while a Supabase auth
  // cookie is still present (a slow session re-read, not a logout).
  if (!user) return <SessionFallback next="/profile" noun="profile" />;

  // Any editable field diverging from its last-saved baseline. Drives the
  // "unsaved changes" hint and the AI-card Save button's enabled state.
  const dirty =
    name.trim() !== (user.name ?? '').trim() ||
    targetRole.trim() !== savedTargetRole.trim() ||
    cvText !== savedCvText;

  const planLabel = user.plan === 'daily' ? 'Day Pass' : user.plan === 'pro' ? 'Pro' : user.plan === 'admin' ? 'Admin' : 'Free';
  const PlanIcon = user.plan === 'admin' ? Shield : user.plan === 'free' ? User : Zap;
  const isDark = mounted && theme === 'dark';

  return (
    <MemberPage>
      <VerifyEmailBanner />
      <PageHeader
        title="My profile"
        description="Manage your account, CV, and preferences."
        actions={
          <Button variant="ghost" onClick={handleLogout} className="-ml-3 px-3 sm:ml-0 sm:px-5">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
          </Button>
        }
      />

      {/* Identity card — avatar, plan badge, completion ring */}
      <Card padding="none" className="mb-6">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span
              aria-hidden="true"
              className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-navy text-2xl font-extrabold text-white ring-4 ring-primary/15 dark:bg-brand-600"
            >
              {(user.name?.[0] ?? user.email[0]).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xl font-extrabold tracking-[-0.02em] text-ink">
                {user.name || user.email.split('@')[0]}
              </p>
              <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-ink-3">
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{user.email}</span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <Badge tone={user.plan === 'free' ? 'neutral' : 'primary'} className="gap-1.5">
                  <PlanIcon className="h-3 w-3" aria-hidden="true" />
                  {planLabel}
                </Badge>
                {user.plan === 'free' && (
                  <Link href="/pricing" className="group inline-flex min-h-[44px] items-center gap-1 rounded-sm text-[13px] font-semibold text-primary-ink hover:underline sm:min-h-0">
                    Upgrade from {PLAN_PRICE.dayPass}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                  </Link>
                )}
                {user.plan !== 'free' && user.plan !== 'admin' && (
                  <Link href="/profile/billing" className="group inline-flex min-h-[44px] items-center gap-1 rounded-sm text-[13px] font-semibold text-ink-3 hover:text-primary-ink hover:underline sm:min-h-0">
                    Manage billing
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>
          {/* Completion meter */}
          <div className="flex items-center gap-3 border-t border-line pt-4 sm:flex-col sm:gap-1.5 sm:border-0 sm:pt-0 sm:text-center">
            <MatchRing value={profileCompletion} size={64} label="profile complete" />
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-ink-4">Complete</p>
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {/* Personal info */}
          <MemberPanel title="Personal info" icon={<User />} headingId="profile-personal-title">
            <form onSubmit={handleSave} className="space-y-5">
              <Field id="profile-name" label="Full name">
                <Input id="profile-name" value={name} onChange={e => setName(e.target.value)} disabled={saving} placeholder="Your name" maxLength={120} />
              </Field>
              <Field id="profile-email" label="Email address" hint="To change your email, contact support.">
                <Input id="profile-email" value={user.email} disabled aria-describedby="profile-email-hint" />
              </Field>
              {/* Enabled whenever the name is valid and we aren't mid-save — the
                  click always produces feedback ("No changes to save" or "Profile
                  saved"), so it never reads as an unresponsive button. It also
                  saves Target Role + Your CV Text below, which is what users
                  expected "Save changes" to do all along. */}
              <div className="flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center">
                <Button type="submit" disabled={saving || !name.trim()} loading={saving} className="w-full sm:w-auto">
                  {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
                {dirty && !saving && (
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-warning-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" />
                    Unsaved changes
                  </span>
                )}
              </div>
            </form>
          </MemberPanel>

          {/* CV */}
          <MemberPanel
            title="Your CV / Resume"
            description="PDF or Word, max 5MB. Keep it on file so it is ready when you apply."
            icon={<FileText />}
            headingId="profile-cv-title"
            actions={!isPro() ? (
              <Link href="/pricing" className={cn(buttonVariants({ variant: 'soft', size: 'sm' }), 'max-sm:h-11')}>
                <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Day Pass or Pro
              </Link>
            ) : undefined}
          >
            {cvUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-success/25 bg-success-soft px-4 py-3">
                <IconBadge tone="success" size="sm" className="bg-surface"><FileCheck2 /></IconBadge>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-success-ink">CV uploaded</p>
                  <a href={cvUrl} target="_blank" rel="noopener" className="inline-flex min-h-11 max-w-full items-center gap-1 rounded-sm text-[13px] font-semibold text-primary-ink hover:underline sm:min-h-0">
                    <span className="truncate">View your CV</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface-2 px-4 py-3">
                <IconBadge tone="neutral" size="sm" className="bg-surface"><FileText /></IconBadge>
                <p className="text-sm text-ink-3">No CV uploaded yet</p>
              </div>
            )}

            <input ref={fileRef} type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={handleCvUpload} />
            {isPro() ? (
              <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={uploading} loading={uploading} className="mt-4 w-full sm:w-auto">
                {!uploading && <Upload className="h-4 w-4" aria-hidden="true" />}
                {uploading ? 'Uploading…' : cvUrl ? 'Replace CV' : 'Upload CV'}
              </Button>
            ) : (
              // Free tier: instead of a dead, greyed-out button (which read as
              // "there's no way to upload"), show an explicit locked panel that
              // says why the option is disabled and links straight to the upgrade.
              <div className="mt-4 rounded-lg border border-primary/20 bg-primary-soft/60 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <IconBadge tone="primary" size="sm" className="bg-surface"><Lock /></IconBadge>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">
                      {cvUrl ? 'Replacing your CV file needs Day Pass or Pro' : 'Uploading a CV file needs Day Pass or Pro'}
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-2">
                      Upgrade to upload or replace your CV file (PDF or Word). Your target role, CV text and AI CV review below stay free.
                    </p>
                    <Link href="/pricing" className={cn(buttonVariants({ variant: 'primary', size: 'sm' }), 'mt-4 max-sm:h-11')}>
                      <Zap className="h-4 w-4" aria-hidden="true" /> Upgrade from {PLAN_PRICE.dayPass}
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </MemberPanel>

          {/* CV review: calls /api/ai/cv-review, so it carries the AI label. */}
          <MemberPanel
            title={<span className="flex flex-wrap items-center gap-2">CV review <AIBadge size="sm" /></span>}
            description="Paste your CV text below for a scored review with rewrite tips."
            icon={<Sparkles />}
            iconTone="ai"
            headingId="profile-review-title"
          >
            <div className="space-y-5">
              <Field id="profile-target-role" label="Target role">
                <Input id="profile-target-role" type="text" value={targetRole} onChange={e => setTargetRole(e.target.value)} disabled={saving} placeholder="e.g. Senior Backend Engineer" maxLength={100} />
              </Field>
              <Field id="profile-cv-text" label="Your CV text">
                <Textarea
                  id="profile-cv-text"
                  value={cvText}
                  onChange={e => setCvText(e.target.value)}
                  disabled={saving}
                  rows={6}
                  maxLength={12000}
                  placeholder="Paste your CV / résumé text here (max 12,000 chars)…"
                  className="resize-y font-mono text-[13px]"
                />
              </Field>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Button onClick={handleReview} disabled={reviewing || cvText.trim().length < 50} loading={reviewing} className="w-full sm:w-auto">
                  {!reviewing && <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  {reviewing ? 'Reviewing…' : 'Review my CV'}
                </Button>
                {/* Persist Target Role + Your CV Text (and any name edit above)
                    without needing to scroll back up to "Save changes". */}
                <Button variant="secondary" onClick={saveProfile} disabled={saving || !dirty} className="w-full sm:w-auto">
                  {saving ? <Spinner /> : <Save className="h-4 w-4" aria-hidden="true" />}
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </div>
              <p className="text-[13px] text-ink-4">Your Target Role and CV text are saved to your profile and restored when you return.</p>
            </div>

            {review && (
              <div className="mt-6 space-y-6 border-t border-line pt-6">
                <div className="flex items-center gap-4 rounded-lg border border-ai/25 bg-ai-soft p-4 sm:p-5">
                  <div className="tabular text-[34px] font-extrabold leading-none tracking-[-0.03em] text-ai-ink">{review.overall_score ?? '–'}</div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.1em] text-ai-ink">Overall score / 100</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-2">{review.headline_summary}</p>
                  </div>
                </div>
                {((Array.isArray(review.strengths) && review.strengths.length > 0) || (Array.isArray(review.gaps) && review.gaps.length > 0)) && (
                  <div className="grid gap-6 sm:grid-cols-2">
                    {Array.isArray(review.strengths) && review.strengths.length > 0 && (
                      <ReviewList title="Strengths" icon={<CircleCheck className="h-4 w-4 text-success-ink" aria-hidden="true" />} items={review.strengths} />
                    )}
                    {Array.isArray(review.gaps) && review.gaps.length > 0 && (
                      <ReviewList title="Gaps" icon={<CircleAlert className="h-4 w-4 text-warning-ink" aria-hidden="true" />} items={review.gaps} />
                    )}
                  </div>
                )}
                {Array.isArray(review.ats_keywords_missing) && review.ats_keywords_missing.length > 0 && (
                  <div>
                    <GroupLabel className="mb-2.5">ATS keywords missing</GroupLabel>
                    <div className="flex flex-wrap gap-1.5">
                      {review.ats_keywords_missing.map((k: string, i: number) => (
                        <Badge key={i} tone="outline">{k}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                {Array.isArray(review.rewrite_tips) && review.rewrite_tips.length > 0 && (
                  <div>
                    <GroupLabel className="mb-2.5">Rewrite tips</GroupLabel>
                    <ul className="space-y-2">
                      {review.rewrite_tips.map((t: any, i: number) => (
                        <li key={i} className="rounded-md bg-surface-2 px-3.5 py-2.5 text-sm leading-relaxed text-ink-2">
                          <span className="mr-1.5 text-xs font-bold uppercase tracking-[0.08em] text-primary-ink">{t.section}</span>
                          {t.tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </MemberPanel>
        </div>

        {/* Settings — merged from the old /settings page: billing, email
            preferences, applications, theme, support, and the danger zone all
            live here now (the /settings route permanently redirects here). */}
        <div className="min-w-0 space-y-6">
          <MemberPanel title="Settings" icon={<Settings />} headingId="profile-settings-title" bodyClassName="space-y-5 p-3 sm:p-3">
            <div>
              <GroupLabel className="px-2 pb-1.5 pt-1">Account</GroupLabel>
              <SettingsLink
                href="/profile/billing"
                icon={<CreditCard />}
                title="Billing & subscription"
                sub="Manage your plan, billing emails and cancellation."
              />
              <SettingsLink
                href="/profile/billing#emails"
                icon={<Bell />}
                title="Email preferences"
                sub="Choose which notifications you receive."
              />
              <SettingsLink
                href="/applications"
                icon={<ClipboardList />}
                title="My applications"
                sub="Track your applied jobs and statuses."
              />
            </div>
            <div>
              <GroupLabel className="px-2 pb-1.5">Appearance</GroupLabel>
              {/* Theme toggle — same next-themes mechanism as the Header. */}
              <button
                type="button"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-pressed={mounted ? isDark : undefined}
                className="group flex min-h-[56px] w-full items-center gap-3 rounded-md px-2 py-2.5 text-left transition-colors hover:bg-surface-2"
              >
                <IconBadge tone="neutral" size="sm">{isDark ? <Moon /> : <Sun />}</IconBadge>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Theme</p>
                  <p className="text-[13px] leading-snug text-ink-3">
                    {mounted ? `Currently ${theme === 'dark' ? 'dark' : 'light'} mode — tap to switch` : 'Switch between light and dark mode'}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className={cn(
                    'relative h-6 w-10 shrink-0 rounded-full transition-colors',
                    isDark ? 'bg-primary' : 'bg-surface-3 ring-1 ring-inset ring-line-strong',
                  )}
                >
                  <span
                    className={cn(
                      'absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform motion-reduce:transition-none',
                      isDark && 'translate-x-4',
                    )}
                  />
                </span>
              </button>
            </div>
            <div>
              <GroupLabel className="px-2 pb-1.5">Help</GroupLabel>
              <SettingsLink
                href="mailto:hello@remotejobs44.com"
                icon={<LifeBuoy />}
                title="Contact support"
                sub="hello@remotejobs44.com"
              />
            </div>
          </MemberPanel>

          <Card as="section" padding="none" aria-labelledby="profile-danger-title" className="border-danger/25">
            <div className="flex items-start gap-3 border-b border-danger/15 px-5 py-4 sm:px-6">
              <IconBadge tone="danger" size="sm" className="mt-px"><ShieldAlert /></IconBadge>
              <div className="min-w-0">
                <h2 id="profile-danger-title" className="text-[15px] font-bold leading-snug text-danger-ink">Danger zone</h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-3">Permanent changes to your account.</p>
              </div>
            </div>
            <div className="p-3">
              <SettingsLink
                href="/profile/billing#danger"
                icon={<Trash2 />}
                title="Delete account"
                sub="Permanently remove your account and data. You’ll confirm on the next screen."
                danger
              />
            </div>
          </Card>
        </div>
      </div>
    </MemberPage>
  );
}

function ReviewList({ title, icon, items }: { title: string; icon: React.ReactNode; items: string[] }) {
  return (
    <div>
      <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-ink-3">{icon} {title}</h3>
      <ul className="space-y-2">
        {items.map((s, i) => (
          <li key={i} className="relative pl-4 text-sm leading-relaxed text-ink-2">
            <span className="absolute left-0 top-[0.6em] h-1.5 w-1.5 rounded-full bg-ink-5" aria-hidden="true" />
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SettingsLink({ href, icon, title, sub, danger }: {
  href: string; icon: React.ReactNode; title: string; sub: string; danger?: boolean;
}) {
  // mailto:/external hrefs get a plain anchor — next/link is for app routes.
  const Tag: any = href.startsWith('/') ? Link : 'a';
  return (
    <Tag
      href={href}
      className={cn(
        'group flex min-h-[56px] items-center gap-3 rounded-md px-2 py-2.5 transition-colors',
        danger ? 'hover:bg-danger-soft' : 'hover:bg-surface-2',
      )}
    >
      <IconBadge tone={danger ? 'danger' : 'neutral'} size="sm">{icon}</IconBadge>
      <div className="min-w-0 flex-1">
        <p className={cn('text-sm font-semibold', danger ? 'text-danger-ink' : 'text-ink')}>{title}</p>
        <p className="text-[13px] leading-snug text-ink-3">{sub}</p>
      </div>
      <ChevronRight
        className={cn('h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none', danger ? 'text-danger-ink/60' : 'text-ink-5')}
        aria-hidden="true"
      />
    </Tag>
  );
}

/** Mirrors the loaded layout (header, identity card, two columns). */
function ProfileSkeleton() {
  return (
    <MemberPage>
      <div role="status" aria-label="Loading your profile">
        <div className="pb-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-3 h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="mb-6 h-[136px] rounded-lg sm:h-[112px]" />
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <Skeleton className="h-[300px] rounded-lg" />
            <Skeleton className="h-[220px] rounded-lg" />
          </div>
          <Skeleton className="h-[420px] rounded-lg" />
        </div>
      </div>
    </MemberPage>
  );
}

export default function ProfilePage() {
  return <ProfileContent />;
}
