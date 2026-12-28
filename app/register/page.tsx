'use client';
// app/register/page.tsx — Supabase email/password registration
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CircleAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUIStore, useAuthStore } from '@/lib/store';
import { resolveRole, destinationForRole } from '@/lib/auth/redirect';
import { validatePassword, friendlyAuthError } from '@/lib/auth/password';
import { setRememberChoice } from '@/lib/auth/remember';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { AuthBrandPanel, AuthSplitLayout } from '@/components/auth/AuthShell';
import { AuthDivider, GoogleIcon, PasswordInput } from '@/components/auth/AuthControls';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { InlineAlert } from '@/components/ui/primitives';
import onTheGo from '@/public/images/on-the-go.jpg';

export default function RegisterPage() {
  const router   = useRouter();
  const supabase = createClient();
  const { toast } = useUIStore();
  const { setUser } = useAuthStore();

  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [agree,    setAgree]    = useState(false);
  const [loading,  setLoading]  = useState(false);
  // Errors stay on the page next to the button (a toast disappears before
  // it can be read and is easy to miss on a phone).
  const [formError, setFormError] = useState('');
  // Honeypot — invisible to real users (off-screen + aria-hidden + autocomplete=off).
  // Bots that auto-fill every input on the page will fill this; we silently
  // pretend the signup succeeded and never call Supabase. No CAPTCHA needed.
  const [website,  setWebsite]  = useState('');

  // If someone is already logged in and lands on /register, send them home —
  // they don't need to create another account. Same guard as on /login.
  useEffect(() => {
    (async () => {
      try {
        const { data: { user: authUser } } = await supabase.auth.getUser();
        if (!authUser) return;
        const role = resolveRole({ profileRole: undefined, email: authUser.email });
        window.location.replace(destinationForRole(role, null));
      } catch {}
    })();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    // Honeypot trip — pretend success, do nothing. Don't surface an error
    // because that tells the bot to retry without the hidden field.
    if (website) {
      toast('Account created! Check your email to confirm.', 'success', 6000);
      router.push('/login?registered=1');
      return;
    }
    if (!agree) { setFormError('Please accept the terms to continue'); return; }
    // Validate and submit the exact same credential on web and mobile.
    const submittedPassword = password;
    // Enforce the full policy the strength meter advertises (length +
    // uppercase + number) here, BEFORE calling Supabase. Previously we only
    // checked length, so an 8-char all-lowercase password passed the client
    // and was rejected by Supabase's stricter server policy — surfacing a
    // raw, cryptic auth error that read as "incorrect password" at signup.
    const passwordError = validatePassword(submittedPassword);
    if (passwordError) { setFormError(passwordError); return; }
    setLoading(true);

    // Registration has no "Remember me" control. Clear a session-only
    // choice left by a previous account before the confirmation round-trip;
    // otherwise AuthSyncProvider would sign this new account out on the next
    // browser restart when the old flag survives in localStorage.
    setRememberChoice(true);

    // try/catch because auth-js THROWS (rather than returning { error })
    // when it can't acquire the cross-tab auth lock within 5s — without
    // the catch, that rejection escaped handleSubmit and left the button
    // stuck on its loading state. Same guard as /login and /reset-password.
    let data: Awaited<ReturnType<typeof supabase.auth.signUp>>['data'];
    let error: Awaited<ReturnType<typeof supabase.auth.signUp>>['error'];
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      setLoading(false);
      setFormError('Signup is taking longer than expected. Check your email before trying again.');
    }, 15_000);
    try {
      ({ data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password: submittedPassword,
        options: {
          data: { name },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      }));
      clearTimeout(timer);
      if (timedOut) return;
    } catch (err: any) {
      clearTimeout(timer);
      if (timedOut) return;
      console.error('[register]', err);
      setFormError(friendlyAuthError(err?.message));
      setLoading(false);
      return;
    }

    if (error) {
      // Translate Supabase's raw auth strings into friendly, actionable copy
      // (e.g. leaked-password / already-registered / stricter server policy)
      // instead of toasting the developer-facing message verbatim.
      setFormError(friendlyAuthError(error.message));
      setLoading(false);
      return;
    }

    // Auto-confirm path: Supabase returns a session immediately. We need to
    // hit /api/profile so the profile row + welcome email get created, then
    // route to /admin or /dashboard based on role.
    if (data.session && data.user) {
      // Clear any leftover persisted store from a different account FIRST,
      // so a slow /api/profile doesn't render the previous user's data.
      try {
        localStorage.removeItem('rj44-auth');
        localStorage.removeItem('rj44-jobs');
      } catch {}

      // /register has no "Remember me" control, so a new account is always a
      // remembered session. Stated explicitly rather than left to default,
      // because a previous user signing in on this browser with the box
      // unticked would otherwise leave a flag behind that signs the NEW
      // account out on the next browser restart.
      setRememberChoice(true);

      // Attribute this signup to a referring agent if they arrived via a
      // referral link. The server reads the httpOnly rj44_ref cookie; we just
      // poke the endpoint. Awaited so it lands before we navigate away.
      try { await fetch('/api/referral/attribute', { method: 'POST', signal: AbortSignal.timeout(8_000) }); } catch {}

      let profile: any = null;
      try {
        const res = await fetch('/api/profile', { signal: AbortSignal.timeout(8_000) });
        if (res.ok) profile = (await res.json())?.profile ?? null;
      } catch {}

      const role = resolveRole({ profileRole: profile?.role, email: data.user.email });

      // For a brand-new signup we always have at least the email + name
      // entered in the form, so it's safe to seed Zustand even if the
      // /api/profile call hasn't finished. New signups are always 'free'
      // unless their email is in the hardcoded admin list.
      setUser({
        id:    data.user.id,
        email: data.user.email!,
        name:  profile?.name ?? name,
        plan:  role === 'admin' ? 'admin' : (profile?.plan ?? 'free'),
        role,
        joinedAt: profile?.created_at ?? new Date().toISOString(),
        profileCompletion: profile?.profile_completion ?? 20,
      });

      toast('Welcome to RiveTalent AI!', 'success', 4000);
      window.location.replace(destinationForRole(role, null));
      return;
    }

    // Confirmation-required path: Supabase will send its own confirmation link.
    toast('Account created! Check your email to confirm.', 'success', 6000);
    router.push('/login?registered=1');
  }

  async function handleGoogleSignup() {
    setLoading(true);
    // OAuth signup also has no remember control. Record the default before
    // navigating away so a previous user's session-only flag cannot be
    // applied to the new account when the callback returns.
    setRememberChoice(true);
    const fallback = setTimeout(() => setLoading(false), 10000);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
      });
      if (error) throw error;
    } catch (err: any) {
      clearTimeout(fallback);
      setLoading(false);
      setFormError(err?.message ?? 'Google sign-up failed. Please try again.');
    }
  }

  return (
    <AuthSplitLayout
      panel={
        <AuthBrandPanel
          image={onTheGo}
          imageClassName="object-[40%_50%]"
          eyebrow="Free to join"
          title="Start your remote job search today."
          description={`Save jobs, use the career tools and make ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days. Upgrade only when you need more.`}
        />
      }
    >
      <div className="w-full max-w-[400px]">
        <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.025em] text-ink sm:text-[30px]">Create your free account</h1>
        <p className="mt-2 text-[15px] text-ink-3">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
            Log in
          </Link>
        </p>

        {/* Social sign-up */}
        <Button
          variant="secondary"
          size="lg"
          block
          onClick={handleGoogleSignup}
          disabled={loading}
          className="mt-7"
        >
          <GoogleIcon />
          Sign up with Google
        </Button>
        {/* The Terms checkbox below gates only the email form, so the Google
            route states the same consent next to its own button. */}
        <p className="mt-3 text-balance text-center text-[13px] leading-relaxed text-ink-3">
          By continuing with Google you agree to our{' '}
          <Link href="/terms" className="font-medium text-ink-2 underline underline-offset-2 hover:text-ink">Terms</Link>
          {' '}and{' '}
          <Link href="/privacy" className="font-medium text-ink-2 underline underline-offset-2 hover:text-ink">Privacy Policy</Link>.
        </p>

        <AuthDivider>or sign up with email</AuthDivider>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Honeypot — off-screen, aria-hidden, tabIndex=-1. Real users
              never see or focus this; auto-fillers and naive crawlers
              will populate any <input name="website"> they see. */}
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

          <Field id="reg-name" label="Full name">
            <Input
              id="reg-name"
              type="text" required value={name} onChange={e => setName(e.target.value)}
              placeholder="Ada Okeke" autoComplete="name"
            />
          </Field>

          <Field id="reg-email" label="Email">
            <Input
              id="reg-email"
              type="email" required value={email} onChange={e => setEmail(e.target.value)}
              placeholder="you@email.com" autoComplete="email"
            />
          </Field>

          <Field id="reg-password" label="Password">
            <PasswordInput
              id="reg-password"
              visible={showPass}
              onToggleVisible={() => setShowPass(!showPass)}
              required value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="At least 8 characters" autoComplete="new-password" minLength={8}
              aria-describedby="reg-password-rules"
            />
            <PasswordStrength password={password} id="reg-password-rules" />
          </Field>

          <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm leading-relaxed text-ink-2">
            <input
              type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)}
              className="mt-[3px] h-[18px] w-[18px] shrink-0 rounded-[5px] border-2 border-line-control bg-surface text-primary focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface dark:bg-surface-2 dark:checked:bg-primary"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Terms</Link>
              {' '}and{' '}
              <Link href="/privacy" className="font-semibold text-primary-ink underline-offset-4 hover:underline">Privacy Policy</Link>.
            </span>
          </label>

          {formError && (
            <InlineAlert tone="danger" icon={<CircleAlert />}>
              {formError}
            </InlineAlert>
          )}

          <Button
            type="submit"
            size="lg"
            block
            loading={loading}
            disabled={loading || !name || !email || !password || !agree}
          >
            {loading ? 'Creating account…' : (
              <>
                Create account
                <ArrowRight className="h-[18px] w-[18px]" />
              </>
            )}
          </Button>
        </form>

        <p className="mt-5 text-balance text-center text-[13px] leading-relaxed text-ink-4">
          Browse free and get {FREE_TRIAL_APPLICATIONS} free applications in your first {FREE_TRIAL_DAYS} days.
        </p>
      </div>
    </AuthSplitLayout>
  );
}
