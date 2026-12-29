'use client';
// app/admin/verify/verify.tsx — admin email one-time-code verification.
//
// After password login, an admin requests a 6-digit code that is emailed to
// the admin mailbox (admin@rivetalent.com), then enters it here to set the
// signed 2FA session cookie that /api/admin routes require.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react';
import { ADMIN_2FA_EMAIL_DISPLAY } from '@/lib/auth/mfa';
import { ADMIN_LOGIN_PATH, ADMIN_VERIFY_PATH, adminNext } from '@/lib/admin/next';
import { AdminAuthFrame } from '../_components/AdminAuthFrame';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { InlineAlert } from '@/components/ui/primitives';

type Phase = 'loading' | 'intro' | 'enter' | 'done' | 'forbidden';

export default function TwoFactorPage() {
  const router = useRouter();
  const search = useSearchParams();
  // Only ever continue inside the admin area (?next= is attacker-controllable).
  const next = adminNext(search.get('next'));

  const [phase, setPhase] = useState<Phase>('loading');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/2fa/status');
        if (!active) return;
        if (res.status === 401 || res.status === 403) { setPhase('forbidden'); return; }
        const data = await res.json().catch(() => ({}));
        setPhase(data?.verified ? 'done' : 'intro');
      } catch {
        if (active) setPhase('intro');
      }
    })();
    return () => { active = false; };
  }, []);

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/2fa/send', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data?.error ?? 'Could not send the code.'); return; }
      setSentTo(data?.sentTo ?? null);
      setPhase('enter');
    } catch {
      setError('Network error — please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    const c = code.replace(/\D/g, '');
    if (c.length < 6) { setError('Enter the 6-digit code.'); return; }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: c }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data?.error ?? 'Verification failed.'); return; }
      setPhase('done');
      router.refresh();
    } catch {
      setError('Network error — please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminAuthFrame title="Two-step check">
      {phase === 'loading' && (
        <p role="status" className="flex items-center gap-2 py-2 text-base text-ink-3">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Loading…
        </p>
      )}

      {phase === 'forbidden' && (
        <div className="flex flex-col gap-5">
          <p className="text-[15px] leading-relaxed text-ink-2">Sign in first, then come back to this check.</p>
          <Link
            href={`${ADMIN_LOGIN_PATH}?next=${encodeURIComponent(ADMIN_VERIFY_PATH)}`}
            className={buttonVariants({ size: 'lg', block: true })}
          >
            Sign in
          </Link>
        </div>
      )}

      {phase === 'intro' && (
        <div className="flex flex-col gap-5">
          <p className="text-[15px] leading-relaxed text-ink-2">
            For security, we&apos;ll email a 6-digit code to <strong className="break-all font-semibold text-ink">{ADMIN_2FA_EMAIL_DISPLAY}</strong>. Enter it to continue to the admin area.
          </p>
          {error && (
            <InlineAlert tone="danger" icon={<CircleAlert />}>
              {error}
            </InlineAlert>
          )}
          <Button
            size="lg"
            block
            onClick={sendCode}
            loading={busy}
          >
            Email me a code
          </Button>
        </div>
      )}

      {phase === 'enter' && (
        <div className="flex flex-col gap-5">
          <p className="text-[15px] leading-relaxed text-ink-2">
            We sent a code to <strong className="break-all font-semibold text-ink">{sentTo ?? ADMIN_2FA_EMAIL_DISPLAY}</strong>. Enter it below (expires in 10 minutes).
          </p>
          <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="flex flex-col gap-4">
            <Field id="admin-2fa-code" label="6-digit code">
              <Input
                id="admin-2fa-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                aria-label="6-digit code"
                className="h-14 text-center font-mono text-2xl font-semibold tracking-[0.4em] tabular"
              />
            </Field>
            {error && (
              <InlineAlert tone="danger" icon={<CircleAlert />}>
                {error}
              </InlineAlert>
            )}
            <Button
              type="submit"
              size="lg"
              block
              loading={busy}
              disabled={busy || code.length < 6}
            >
              Verify
            </Button>
          </form>
          <Button
            variant="ghost"
            block
            onClick={sendCode}
            disabled={busy}
            className="text-ink-3"
          >
            Didn&apos;t get it? Resend code
          </Button>
        </div>
      )}

      {phase === 'done' && (
        <div className="flex flex-col gap-5">
          <InlineAlert tone="success" icon={<CircleCheck />}>
            <span className="font-semibold">Verified for this session.</span>
          </InlineAlert>
          <Button
            size="lg"
            block
            onClick={() => router.replace(next)}
          >
            Continue
          </Button>
        </div>
      )}
    </AdminAuthFrame>
  );
}
