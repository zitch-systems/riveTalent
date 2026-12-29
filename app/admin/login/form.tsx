'use client';
// app/admin/login/form.tsx — email and password, nothing else. No Google, no
// sign-up, no password reset, no "remember me": this screen is only for the
// people who run the site, and it is reached only through the private link.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CircleAlert } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore } from '@/lib/store';
import { resolveRole } from '@/lib/auth/redirect';
import { resolvePlan } from '@/lib/auth/plan';
import { setRememberChoice } from '@/lib/auth/remember';
import { adminNext } from '@/lib/admin/next';
import { PasswordInput } from '@/components/auth/AuthControls';
import { AdminAuthFrame } from '../_components/AdminAuthFrame';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { InlineAlert } from '@/components/ui/primitives';

type Profile = {
  role?: string | null;
  plan?: string | null;
  plan_expires_at?: string | null;
  name?: string | null;
  created_at?: string | null;
  profile_completion?: number | null;
};

/** Best effort: the signed-in user's profile row, or null. */
async function loadProfile(): Promise<Profile | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch('/api/profile', { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    return json?.profile ?? null;
  } catch {
    return null;
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ]);
}

export default function AdminLoginForm() {
  const search = useSearchParams();
  const setUser = useAuthStore(s => s.setUser);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Already signed in as an admin on this browser? Go straight in.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: { user } } = await createClient().auth.getUser();
        if (!user || !active) return;
        const profile = await loadProfile();
        if (!active) return;
        if (resolveRole({ profileRole: profile?.role, email: user.email }) === 'admin') {
          window.location.replace(adminNext(search.get('next')));
        }
      } catch { /* stay on the form */ }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const supabase = createClient();
    try {
      const address = email.trim().toLowerCase();
      let { data, error: authError } = await withTimeout(
        supabase.auth.signInWithPassword({ email: address, password }), 15000);
      // Accounts made by older web releases had their password trimmed.
      if (authError?.code === 'invalid_credentials' && password !== password.trim()) {
        ({ data, error: authError } = await withTimeout(
          supabase.auth.signInWithPassword({ email: address, password: password.trim() }), 15000));
      }
      if (authError || !data?.user) {
        // A wrong password and an unknown email get the same words, so this
        // screen never says which emails have accounts. Anything else (no
        // connection, the sign-in service down) says so instead of blaming
        // the password.
        const msg = (authError?.message ?? '').toLowerCase();
        const isCredential = authError?.code === 'invalid_credentials'
          || msg.includes('invalid') || msg.includes('credentials')
          || msg.includes('password') || msg.includes('not found');
        setError(isCredential || !authError
          ? 'Wrong email or password.'
          : 'Sign-in failed. Check your connection and try again.');
        setBusy(false);
        return;
      }

      const profile = await loadProfile();
      const role = resolveRole({ profileRole: profile?.role, email: data.user.email });
      if (role !== 'admin') {
        // Signed in, but not as an admin: end the session this form just made
        // (this browser only) rather than leave a member signed in here.
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        setError(profile
          ? 'This account does not have admin access.'
          : 'We could not check this account’s access. Please try again.');
        setBusy(false);
        return;
      }

      // Start from a clean client store so nothing from a previous account
      // shows, then record the admin like the public sign-in does.
      try {
        localStorage.removeItem('rj44-auth');
        localStorage.removeItem('rj44-jobs');
      } catch { /* private mode */ }
      setRememberChoice(true);
      if (profile) {
        setUser({
          id: data.user.id,
          email: data.user.email!,
          name: profile.name ?? data.user.email!.split('@')[0],
          plan: resolvePlan({
            role,
            dbPlan: profile.plan,
            planExpiresAt: profile.plan_expires_at,
            currentClientPlan: null,
          }),
          role,
          joinedAt: profile.created_at ?? new Date().toISOString(),
          profileCompletion: profile.profile_completion ?? 20,
        });
      }
      window.location.replace(adminNext(search.get('next')));
    } catch {
      setError('Sign-in took too long. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <AdminAuthFrame title="Sign in">
        {error && (
          <InlineAlert tone="danger" icon={<CircleAlert />} className="mb-4">
            {error}
          </InlineAlert>
        )}

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6"
        >
          <Field id="admin-email" label="Email">
            <Input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={e => setEmail(e.target.value)}
              disabled={busy}
            />
          </Field>
          <Field id="admin-password" label="Password">
            <PasswordInput
              id="admin-password"
              visible={showPass}
              onToggleVisible={() => setShowPass(v => !v)}
              required
              autoComplete="current-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={busy}
            />
          </Field>
          <Button
            type="submit"
            size="lg"
            block
            loading={busy}
            disabled={busy || !email.trim() || !password}
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
    </AdminAuthFrame>
  );
}
