'use client';
// app/agent/layout.tsx — gate for the agent referral portal.
//
// Access is by ROLE, not subscription: any user whose profiles.role is
// 'agent' gets in, regardless of their own plan. Mirrors the optimistic-
// then-verified pattern of app/admin/layout.tsx — render instantly when the
// persisted session already looks like an agent, then confirm against the
// live session in the background and bounce if the guess was wrong. Every
// /api/agent/* route independently enforces requireAgent, so this layout is
// UX, not the security boundary.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Megaphone, LogOut, ArrowLeft } from 'lucide-react';
import { createClient, getAuthedUserSafe } from '@/lib/supabase/client';
import { resolveRole } from '@/lib/auth/redirect';
import { useAuthStore } from '@/lib/store';
import { Container, IconBadge } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { BrandLoader } from '@/components/ui/BrandLoader';

export default function AgentLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const persistedUser = useAuthStore(s => s.user);
  const persistedAgent = persistedUser?.role === 'agent';

  const [verifiedReady, setVerifiedReady] = useState(false);
  const ready = persistedAgent || verifiedReady;
  const agentName = persistedUser?.name ?? persistedUser?.email?.split('@')[0] ?? 'Agent';

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    async function check() {
      const supabase = createClient();
      const { user, status } = await getAuthedUserSafe(supabase);
      if (cancelled) return;
      if (status === 'unauthed') { router.replace('/login?next=/agent'); return; }
      if (status === 'transient') {
        retryTimer = setTimeout(() => { if (!cancelled) check(); }, 2000);
        return;
      }
      if (!user) { router.replace('/login?next=/agent'); return; }

      let profile: { role?: string } | null = null;
      try {
        const queryPromise = supabase
          .from('profiles').select('role').eq('id', user.id).maybeSingle()
          .then(({ data }) => data);
        const timeoutPromise = new Promise<null>(res => setTimeout(() => res(null), 5000));
        profile = await Promise.race([queryPromise, timeoutPromise]);
      } catch {}
      if (cancelled) return;

      // A failed/timed-out fetch is NOT proof of non-agent. If the persisted
      // session says agent, render and let /api/agent/* enforce — don't bounce
      // a real agent to /dashboard on a transient blip.
      if (!profile) {
        if (useAuthStore.getState().user?.role === 'agent') { setVerifiedReady(true); return; }
        router.replace('/dashboard');
        return;
      }

      const role = resolveRole({ profileRole: profile.role, email: user.email });
      if (role === 'agent') { setVerifiedReady(true); return; }
      if (role === 'admin') { router.replace('/admin'); return; }
      router.replace('/dashboard');
    }
    check();
    return () => { cancelled = true; if (retryTimer) clearTimeout(retryTimer); };
  }, [router]);

  async function handleLogout() {
    const supabase = createClient();
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith('sb-') || k.startsWith('supabase') || k.startsWith('rj44')) {
          localStorage.removeItem(k);
        }
      });
    } catch {}
    await supabase.auth.signOut();
    window.location.replace('/login');
  }

  if (!ready) {
    return (
      <div className="grid min-h-[70dvh] place-items-center bg-canvas px-6">
        <BrandLoader label="Verifying access…" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-canvas">
      {/* Portal bar: sits under the site header and names the context. */}
      <div className="border-b border-line bg-surface">
        <Container className="flex h-16 items-center gap-3">
          <IconBadge tone="primary" size="md">
            <Megaphone />
          </IconBadge>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-primary-ink">Agent portal</p>
            <p className="truncate text-[13px] text-ink-3">{agentName}</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-11 px-3 md:h-9' })}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Back to site</span>
            </Link>
            <button type="button" onClick={handleLogout}
              className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'h-11 px-3 text-danger-ink hover:bg-danger-soft hover:text-danger-ink md:h-9' })}>
              <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
            </button>
          </div>
        </Container>
      </div>
      <Container className="py-6 sm:py-8">{children}</Container>
    </div>
  );
}
