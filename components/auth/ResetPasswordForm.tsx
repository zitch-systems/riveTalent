'use client';
// components/auth/ResetPasswordForm.tsx
//
// Form-only client island for /reset-password. The page shell (logo,
// heading, "set new password" copy) is server-rendered.
import { useState } from 'react';
import { CircleAlert, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUIStore } from '@/lib/store';
import { validatePassword, friendlyAuthError } from '@/lib/auth/password';
import { PasswordInput } from '@/components/auth/AuthControls';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Card, InlineAlert } from '@/components/ui/primitives';

export function ResetPasswordForm() {
  const { toast } = useUIStore();
  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [formError, setFormError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    // Preserve the exact password, matching signup and mobile sign-in.
    // Same policy as signup (length + uppercase + number) — see
    // lib/auth/password.ts. A new password must be at least as strong as
    // one created at registration.
    const passwordError = validatePassword(password);
    if (passwordError) { setFormError(passwordError); return; }
    if (password !== confirm) { setFormError('Passwords do not match'); return; }
    setLoading(true);

    // Watchdog: never leave the button stuck on "Updating…". Same pattern
    // as /login's sign-in watchdog. updateUser() can stall past its result
    // in two real ways: a slow /auth/v1/user round-trip, or waiting on the
    // cross-tab auth lock (navigator.locks) that another tab is holding —
    // and when that lock wait exceeds 5s, auth-js THROWS
    // NavigatorLockAcquireTimeoutError instead of returning { error }.
    // Without the try/catch below, that throw escaped handleSubmit as an
    // unhandled rejection and the spinner span forever.
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      setLoading(false);
      setFormError('This is taking longer than expected. Please try again.');
    }, 15000);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      clearTimeout(timer);
      if (timedOut) return; // user already saw the timeout message
      if (error) {
        // Friendly, actionable copy instead of raw GoTrue text — e.g. a
        // leaked-password rejection tells the user to pick a different one.
        // Full detail stays in the console for support.
        console.error('[reset-password]', error.message);
        // No recovery session — the emailed link expired, was already used,
        // or the cookies didn't survive to this page. Only a fresh link fixes
        // that, so say so instead of the raw "Auth session missing!".
        const msg = /session/i.test(error.message)
          ? 'Your reset link has expired or was already used. Please request a new one from the login page.'
          : friendlyAuthError(error.message);
        setFormError(msg);
        setLoading(false);
        return;
      }
      toast('Password updated! Please log in.', 'success');
      window.location.replace('/login');
    } catch (err: unknown) {
      clearTimeout(timer);
      if (timedOut) return;
      console.error('[reset-password]', err);
      setFormError('Could not update your password. Please try again.');
      setLoading(false);
    }
  }

  return (
    <Card variant="raised" padding="lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field id="new-password" label="New password">
          <PasswordInput
            id="new-password"
            visible={showPass}
            onToggleVisible={() => setShowPass(!showPass)}
            exposePressed
            required value={password}
            onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"
            autoComplete="new-password"
            aria-describedby="new-password-rules"
          />
          {/* Disclose the rules validatePassword() enforces, matching /register. */}
          <PasswordStrength password={password} id="new-password-rules" />
        </Field>
        <Field id="confirm-password" label="Confirm password">
          <Input id="confirm-password" type="password" required value={confirm}
            onChange={e => setConfirm(e.target.value)} placeholder="Repeat password"
            autoComplete="new-password" />
        </Field>
        {formError && (
          <InlineAlert tone="danger" icon={<CircleAlert />}>
            {formError}
          </InlineAlert>
        )}
        <Button type="submit" size="lg" block loading={loading} disabled={loading || !password || !confirm} className="mt-1">
          {!loading && <Lock className="h-4 w-4" />}
          {loading ? 'Updating…' : 'Set new password'}
        </Button>
      </form>
    </Card>
  );
}
