'use client';
// components/auth/ForgotPasswordForm.tsx
//
// Form-only client island. Always renders the "check your email"
// confirmation regardless of whether the address exists, closing the
// account-enumeration vector.
import { useState } from 'react';
import { CircleAlert, MailCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Card, IconBadge, InlineAlert } from '@/components/ui/primitives';

export function ForgotPasswordForm() {
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [website, setWebsite] = useState('');
  const [requestError, setRequestError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (website) {
      setSent(true);
      return;
    }

    setLoading(true);
    setRequestError('');
    const normalizedEmail = email.trim().toLowerCase();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        }),
        new Promise<null>(resolve => {
          timer = setTimeout(() => resolve(null), 15_000);
        }),
      ]);
      if (!result) {
        setRequestError('The request is taking too long. Please try again.');
        return;
      }
      if (result.error) console.error('[forgot-password]', result.error.message);
    } catch (err) {
      console.error('[forgot-password]', err);
    } finally {
      if (timer) clearTimeout(timer);
      setLoading(false);
    }
    // Do this for both success and server errors so the form never reveals
    // whether an address is registered.
    setSent(true);
    setLoading(false);
  }

  if (sent) {
    return (
      <Card variant="raised" padding="lg" className="text-center" aria-live="polite">
        <IconBadge tone="success" size="lg">
          <MailCheck />
        </IconBadge>
        <p className="mt-4 text-lg font-bold tracking-[-0.015em] text-ink">Check your email</p>
        {/* Worded as a condition: the same screen shows whether or not the
            address has an account, so it must not claim an email was sent. */}
        <p className="mt-1.5 text-sm leading-relaxed text-ink-3">
          If an account exists for <strong className="break-words font-semibold text-ink">{email}</strong>, we have sent a password reset link to it.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-3">
          Can&rsquo;t find it? Check your spam folder. Signed up with Google? Use &ldquo;Continue with Google&rdquo; on the login page.
        </p>
      </Card>
    );
  }

  return (
    <Card variant="raised" padding="lg">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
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
        <Field id="forgot-email" label="Email address">
          <Input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            inputMode="email"
          />
        </Field>
        {requestError && (
          <InlineAlert tone="danger" icon={<CircleAlert />}>
            {requestError}
          </InlineAlert>
        )}
        <Button type="submit" size="lg" block loading={loading} disabled={loading || !email.trim()}>
          {loading ? 'Sending…' : 'Send reset link'}
        </Button>
      </form>
    </Card>
  );
}
