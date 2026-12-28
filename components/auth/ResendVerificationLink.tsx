'use client';
// components/auth/ResendVerificationLink.tsx
//
// "Didn't receive a verification email?" affordance for the login page.
//
// Background: when Supabase's "Enable email confirmations" dashboard
// setting is ON (it is on this project), an unverified account can't
// sign in — signInWithPassword returns an "Email not confirmed"
// error which the login page collapses into the generic
// "Invalid email or password" message (to prevent account enumeration
// via the response text). That leaves a real user who never received
// or lost their confirmation email with no UX path: they can't sign
// in, /forgot-password sends a recovery link not a confirmation link,
// and they can't see VerifyEmailBanner because they can't reach
// /dashboard.
//
// This component bridges that gap. Default render is a tiny link;
// click expands into an inline email-input form. On submit it calls
// supabase.auth.resend({ type: 'signup' }) — Supabase rate-limits this
// per-email upstream, so we don't add another layer. We ALWAYS render
// the same "if an account exists, check your inbox" message
// regardless of whether the resend actually fired, so a probing user
// can't enumerate which addresses are registered + unverified.
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Mail, Loader2, Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { InlineAlert } from '@/components/ui/primitives';

export function ResendVerificationLink() {
  const supabase = createClient();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleResend(e: React.FormEvent) {
    e.preventDefault();
    if (sending || done || !email.trim()) return;
    setSending(true);
    try {
      // The redirect path the user lands on after clicking the link
      // mirrors /register so a fresh signup and a re-sent confirmation
      // end at the same place.
      await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard` },
      });
    } catch {
      // Swallow — see the "always render the same message" rationale
      // in the file header.
    }
    setDone(true);
    setSending(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-mx-1 inline-flex min-h-11 items-center rounded-sm px-1 text-sm font-medium text-ink-3 underline-offset-4 transition-colors hover:text-primary-ink hover:underline"
      >
        Didn&rsquo;t receive a verification email?
      </button>
    );
  }

  if (done) {
    return (
      <InlineAlert tone="success" icon={<Check />} className="text-left">
        If an account exists for that address and isn&rsquo;t confirmed yet, we&rsquo;ve sent the verification link. Check your inbox and spam folder.
      </InlineAlert>
    );
  }

  return (
    <form onSubmit={handleResend} className="rounded-md border border-line bg-surface p-4 text-left shadow-xs">
      <Label htmlFor="resend-verification-email">
        Email address
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="resend-verification-email"
          type="email"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          disabled={sending}
          className="min-w-0 flex-1"
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={sending || !email.trim()}
          className="shrink-0"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Mail className="h-4 w-4" />}
          {sending ? 'Sending' : 'Resend'}
        </Button>
      </div>
    </form>
  );
}
