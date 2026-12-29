'use client';
import Link from 'next/link';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore } from '@/lib/store';
import { resolveRole, publicDestinationForRole } from '@/lib/auth/redirect';
import { resolvePlan } from '@/lib/auth/plan';
import { describeAuthCallbackError } from '@/lib/auth/callback-error';
import { setRememberChoice } from '@/lib/auth/remember';
import { useWithNext } from '@/lib/auth/use-next-param';
import { ResendVerificationLink } from '@/components/auth/ResendVerificationLink';
import { AuthScreen, authLeadLink } from '@/components/auth/AuthShell';
import { AuthDivider, GoogleIcon, PasswordInput } from '@/components/auth/AuthControls';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { InlineAlert, Skeleton } from '@/components/ui/primitives';

function LoginForm() {
  const searchParams = useSearchParams();
  const { setUser }  = useAuthStore();

  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading,  setLoading]  = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success,  setSuccess]  = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  // Honeypot. Same off-screen pattern as /register + /contact +
  // /forgot-password. Bots that auto-fill every input populate this;
  // real users never see or focus it. On trip we pretend the sign-in
  // succeeded (set the success spinner) but never call Supabase, so
  // the bot doesn't learn the field exists and doesn't get a session.
  const [website, setWebsite] = useState('');

  useEffect(() => {
    // Turn the opaque `?error=…&reason=…` the callback attaches into an
    // actionable message. `reason` carries the real cause (expired link,
    // missing PKCE verifier, no code, provider denial); the old code showed
    // only "auth callback failed" and dropped it entirely.
    const err = searchParams.get('error');
    if (err) {
      const reason = searchParams.get('reason');
      setErrorMsg(
        // searchParams.get() is already URL-decoded. Avoid decoding a
        // second time: a malformed value such as `?error=%` would otherwise
        // throw URIError and abort the rest of this effect (including the
        // prefilled email and existing-session redirect).
        describeAuthCallbackError(err, reason) ?? err.replace(/_/g, ' '),
      );
    }
    if (searchParams.get('registered') === '1') {
      setSuccess(true);
      setErrorMsg('');
    }
    // Pre-fill email if passed (e.g. from "already registered" redirect).
    // decodeURIComponent throws on malformed % sequences ("foo%" etc.) —
    // wrap so a bad email param doesn't kill the entire useEffect (which
    // would also block the already-logged-in redirect just below).
    const emailParam = searchParams.get('email');
    if (emailParam) {
      try { setEmail(decodeURIComponent(emailParam)); }
      catch { setEmail(emailParam); }
    }

    // If someone is already logged in and lands on /login, send them straight
    // to their home. Without this, signing in as a different account briefly
    // shows the previous user's persisted state in the Header — confusing
    // and also a UX nuisance. We verify against the live Supabase session
    // (not just persisted Zustand) so a stale localStorage doesn't trick us
    // into redirecting a logged-out user.
    (async () => {
      try {
        const supabase = createClient();
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (!authUser) return;
        const role = resolveRole({ profileRole: undefined, email: authUser.email });
        const next = searchParams.get('next');
        window.location.replace(publicDestinationForRole(role, next));
      } catch {}
    })();
  }, []);

  async function handleGoogleLogin() {
    setLoading(true);
    setErrorMsg('');
    // Safety: reset loading if OAuth redirect doesn't happen within 10s
    const fallback = setTimeout(() => setLoading(false), 10000);
    // Record the choice before we navigate away — the OAuth round-trip lands
    // back on /auth/callback, not here, so this is the last chance to read it.
    setRememberChoice(remember);
    try {
      const supabase = createClient();
      const next = searchParams.get('next') ?? '/dashboard';
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (error) throw error;
    } catch (err: any) {
      clearTimeout(fallback);
      setLoading(false);
      setErrorMsg(err?.message ?? 'Google sign-in failed. Please try again.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // Honeypot trip — pretend the sign-in is in flight then settle on
    // a generic "Invalid email or password" error after a short
    // delay. Don't redirect, don't call Supabase. The bot sees the
    // exact same shape as a wrong-password attempt.
    if (website) {
      setLoading(true);
      setErrorMsg('');
      setTimeout(() => {
        setLoading(false);
        setErrorMsg('Invalid email or password. Please try again.');
      }, 800);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccess(false);
    setUnconfirmed(false);

    // 15s timer ONLY covers the auth call — profile fetch is best-effort with its own timeout
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      setLoading(false);
      setErrorMsg('Request timed out. Check your connection and try again.');
    }, 15000);

    try {
      const supabase = createClient();

      // Passwords are exact credentials (including spaces). Only fall back to
      // the old trimmed behavior after an invalid-credentials response, for
      // accounts created by earlier web releases which silently trimmed them.
      let { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (!timedOut && error?.code === 'invalid_credentials' && password !== password.trim()) {
        ({ data, error } = await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(), password: password.trim(),
        }));
      }

      // Auth call returned — clear the timer regardless of outcome
      clearTimeout(timer);
      if (timedOut) return; // user already saw the timeout message; bail out

      if (error) {
        setLoading(false);
        // Supabase answers this only after the right password, so saying it
        // tells nobody else that the account exists.
        if (error.code === 'email_not_confirmed') { setUnconfirmed(true); return; }
        // SECURITY: every other failure gets one generic message, so the text
        // never shows whether an email has an account.
        const msg = error.message.toLowerCase();
        const isCredential =
          msg.includes('invalid') ||
          msg.includes('credentials') ||
          msg.includes('password') ||
          msg.includes('not found');
        // Generic, enumeration-safe nudge: accounts created via Google have no
        // password, so a password attempt always fails here. Pointing every
        // failed attempt at "Continue with Google" reveals nothing about which
        // emails exist, but rescues OAuth users who don't realise they never
        // set a password.
        setErrorMsg(isCredential
          ? 'Invalid email or password. If you signed up with Google, use “Continue with Google” above.'
          : 'Sign-in failed. Please try again.');
        return;
      }

      if (!data?.user) {
        setLoading(false);
        setErrorMsg('Login failed. Please try again.');
        return;
      }

      // Wipe persisted client store from any previous user before writing the
      // new one, so stale role/plan from a different account can't leak through.
      try {
        localStorage.removeItem('rj44-auth');
        localStorage.removeItem('rj44-jobs');
      } catch {}

      // Honour the "Remember me" checkbox. Until now it was wired to state and
      // read by nothing — unticking it did not stop the session persisting
      // across browser restarts, which is precisely what it promises on a
      // shared machine. AuthSyncProvider ends the session on the next cold
      // start when this records an unticked box. See lib/auth/remember.ts.
      setRememberChoice(remember);

      // Best-effort profile fetch — never blocks login on failure
      let profile: any = null;
      try {
        const ctrl = new AbortController();
        const abortTimer = setTimeout(() => ctrl.abort(), 4000);
        const res = await fetch('/api/profile', { signal: ctrl.signal });
        clearTimeout(abortTimer);
        if (res.ok) {
          const json = await res.json();
          if (json?.profile) profile = json.profile;
        }
      } catch {}

      // Hardcoded-admin email check works without a profile fetch. The
      // public sign-in never routes to /admin (see publicDestinationForRole).
      const resolvedRole = resolveRole({ profileRole: profile?.role, email: data.user.email });

      if (profile) {
        const plan = resolvePlan({
          role: resolvedRole,
          dbPlan: profile.plan,
          planExpiresAt: profile.plan_expires_at,
          currentClientPlan: typeof window !== 'undefined' ? useAuthStore.getState().user?.plan : null,
        });
        setUser({
          id:    data.user.id,
          email: data.user.email!,
          name:  profile.name ?? data.user.email!.split('@')[0],
          plan,
          role:  resolvedRole,
          joinedAt: profile.created_at ?? new Date().toISOString(),
          profileCompletion: profile.profile_completion ?? 20,
        });
      }
      // No profile (timeout / RLS hiccup / cold start): DON'T write a
      // half-complete user object with plan='free'. That's how paying
      // users briefly appeared unsubscribed. The dashboard / admin
      // layout will fetch a fresh profile on mount and call setUser
      // there with the correct plan.

      const dest = publicDestinationForRole(resolvedRole, searchParams.get('next'));
      window.location.replace(dest);

    } catch (err: any) {
      clearTimeout(timer);
      if (timedOut) return;
      setLoading(false);
      setErrorMsg(err?.message ?? 'An error occurred. Please try again.');
    }
  }

  return (
    <>
      {(success || errorMsg || unconfirmed) && (
        <div className="mb-5 space-y-3">
          {success && (
            // The same words whether or not the address already had an
            // account: Supabase sends nothing to one that did, and this page
            // can't say which happened without revealing it.
            <InlineAlert tone="success" title="Check your email" icon={<CircleCheck />}>
              Open the confirmation link we sent, then log in below. No email after a few minutes?
              Look in your spam folder. If you already have an account, log in or{' '}
              <Link href="/forgot-password" className="font-semibold underline underline-offset-2">reset your password</Link>.
            </InlineAlert>
          )}
          {unconfirmed && (
            <>
              <InlineAlert tone="warning" title="Confirm your email first" icon={<CircleAlert />}>
                Your password is right, but the email address isn’t confirmed yet. Open the link in the email we sent
                you, or get a new one below.
              </InlineAlert>
              <ResendVerificationLink initialEmail={email} />
            </>
          )}
          {errorMsg && (
            <InlineAlert tone="danger" icon={<CircleAlert />}>
              {errorMsg}
            </InlineAlert>
          )}
        </div>
      )}

      {/* Social sign-in */}
      <Button
        variant="secondary"
        size="lg"
        block
        onClick={handleGoogleLogin}
        disabled={loading}
      >
        <GoogleIcon />
        Continue with Google
      </Button>

      <AuthDivider>or sign in with email</AuthDivider>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Honeypot — off-screen, aria-hidden, tabIndex=-1. Real users
            never see or focus this; auto-fillers populate it. */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: '1px', height: '1px', overflow: 'hidden' }}>
          <label>Website (leave blank)
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={e => setWebsite(e.target.value)}
            />
          </label>
        </div>

        <Field id="login-email" label="Email">
          <Input
            id="login-email"
            type="email" required autoComplete="email"
            value={email} onChange={e => setEmail(e.target.value)}
            placeholder="you@email.com"
            disabled={loading}
          />
        </Field>

        <Field id="login-password" label="Password">
          <PasswordInput
            id="login-password"
            visible={showPass}
            onToggleVisible={() => setShowPass(!showPass)}
            required autoComplete="current-password"
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            disabled={loading}
          />
        </Field>

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="inline-flex min-h-11 cursor-pointer select-none items-center gap-2.5 text-ink-2">
            <input
              type="checkbox"
              checked={remember}
              onChange={e => setRemember(e.target.checked)}
              className="h-[18px] w-[18px] rounded-[5px] border-2 border-line-control bg-surface text-primary focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface dark:bg-surface-2 dark:checked:bg-primary"
            />
            Remember me
          </label>
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center font-semibold text-primary-ink underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          block
          loading={loading}
          disabled={loading || !email.trim() || !password}
        >
          {loading ? 'Signing in…' : 'Log in'}
        </Button>
      </form>

      <p className="mt-5 text-sm leading-relaxed text-ink-3">
        By continuing you agree to our{' '}
        <Link href="/terms" className="font-medium text-ink-2 underline underline-offset-2 hover:text-ink">Terms</Link>
        {' '}&amp;{' '}
        <Link href="/privacy" className="font-medium text-ink-2 underline underline-offset-2 hover:text-ink">Privacy Policy</Link>.
      </p>

      {!unconfirmed && (
        <div className="mt-3">
          <ResendVerificationLink />
        </div>
      )}
    </>
  );
}

export default function LoginPage() {
  const register = useWithNext('/register');
  return (
    <AuthScreen
      photo="river"
      title="Welcome back"
      lead={
        <p>
          New to RiveTalent AI?{' '}
          <Link href={register} className={authLeadLink}>Create a free account</Link>
        </p>
      }
    >
      <Suspense fallback={
        <div aria-hidden="true">
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="mt-[72px] h-11 w-full rounded-md" />
          <Skeleton className="mt-11 h-11 w-full rounded-md" />
          <Skeleton className="mt-[76px] h-12 w-full rounded-md" />
        </div>
      }>
        <LoginForm />
      </Suspense>
    </AuthScreen>
  );
}
