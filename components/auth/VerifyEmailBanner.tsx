'use client';
// components/auth/VerifyEmailBanner.tsx
//
// Surfaces a "please verify your email" affordance when the signed-in
// user's auth.users row has email_confirmed_at IS NULL.
//
// Why it exists: the round-32 server-side gates on
// /api/applications, /api/cv, /api/ai/*, /api/alerts, and
// /api/paystack/initialize return 403 to unverified users with a
// "check your inbox" message. Without this banner, that error only
// fires AFTER the user attempts the action — they had no signal that
// their account was in a half-set-up state, and no UX path to
// re-trigger the confirmation email if the original got lost in
// spam, mistyped, or expired.
//
// Mount this near the top of any page a signed-in user spends time
// on (dashboard, profile, applications). The component self-hides
// when the user is signed-out or already confirmed.
//
// Resend uses the supabase-js client `auth.resend({ type: 'signup' })`
// call — Supabase enforces its own rate-limit on this (per email),
// so we don't need to add one here. Generic toast on error so a
// rate-limit message can't be used to enumerate accounts.
import { useEffect, useState } from 'react';
import { Mail, Loader2, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUIStore } from '@/lib/store';
import { Button } from '@/components/ui/Button';

export function VerifyEmailBanner() {
  const supabase = createClient();
  const { toast } = useUIStore();
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Direct getUser() rather than the persisted Zustand store
      // because email_confirmed_at isn't shipped into the rj44-auth
      // shape — Zustand only persists name/plan/role/etc. Pulling
      // straight from the auth client is one round-trip but always
      // fresh (the user may have just clicked the link in another
      // tab and we want the banner to disappear after a soft refresh).
      const { data: { user } } = await supabase.auth.getUser();
      if (cancelled || !user) return;
      if (!user.email_confirmed_at && user.email) {
        setUnconfirmed(true);
        setEmail(user.email);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  async function handleResend() {
    if (sending || sent || !email) return;
    setSending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
      });
      if (error) throw new Error(error.message);
      setSent(true);
      toast('Verification email sent. Check your inbox.', 'success', 5000);
    } catch {
      // Surface generic copy — Supabase's rate-limit string would
      // confirm the address is on file and leak account existence
      // to anyone shoulder-surfing.
      toast('Could not send verification email. Try again in a few minutes.', 'error', 6000);
    } finally {
      setSending(false);
    }
  }

  if (!unconfirmed) return null;

  return (
    <div
      className="mb-6 flex flex-col gap-4 rounded-lg border border-warning/30 bg-warning-soft p-4 sm:flex-row sm:items-center sm:p-5"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-surface text-warning-ink shadow-xs ring-1 ring-inset ring-warning/25 [&_svg]:h-5 [&_svg]:w-5"
        >
          <Mail />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold text-ink">
            Confirm your email to unlock the full account
          </p>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-2">
            We sent a verification link to <strong className="break-all font-semibold text-ink">{email}</strong>. Click it to apply for jobs, use AI tools, and subscribe.
          </p>
        </div>
      </div>
      <Button
        variant="secondary"
        size="md"
        onClick={handleResend}
        disabled={sending || sent}
        className="shrink-0 self-start sm:self-auto"
      >
        {sent ? (
          <>
            <Check className="h-4 w-4 text-success-ink" /> Sent
          </>
        ) : sending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> Sending
          </>
        ) : (
          <>Resend email</>
        )}
      </Button>
    </div>
  );
}
