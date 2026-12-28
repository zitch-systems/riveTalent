'use client';
// components/rive/RiveHub.tsx — what /rive-ai shows: visitors read about it,
// members use it. The page is public and static, so the switch happens here.
import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { Bell, Bookmark, ChevronRight, ClipboardCheck, GraduationCap } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { Card, Container } from '@/components/ui/primitives';
import { CAREER_TOOLS } from '@/components/layout/nav-config';
import { useAuthStore } from '@/lib/store';
import { CvMatches } from './CvMatches';

const never = () => () => {};

const MORE = [
  { href: '/courses',              label: 'Courses',      desc: 'Free courses for the skills jobs ask for', icon: GraduationCap },
  { href: '/profile#profile-review-title',    label: 'AI CV review', desc: 'A score with strengths, gaps and tips',    icon: ClipboardCheck },
  { href: '/saved',                label: 'Saved jobs',   desc: 'The jobs you kept for later',              icon: Bookmark },
  { href: '/alerts',               label: 'Job alerts',   desc: 'New jobs by email when they match',        icon: Bell },
];

export function RiveHub({ visitor }: { visitor: ReactNode }) {
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const { user, isLoggedIn } = useAuthStore();
  if (!mounted || !isLoggedIn() || !user) return visitor;
  return (
    <Container className="pb-16 pt-5 sm:pt-10">
      <header className="flex items-start gap-3.5">
        <LogoMark title="" className="mt-1 h-8 sm:h-9" />
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-[34px]">Rive AI</h1>
          <p className="mt-1 max-w-[52ch] text-[15px] leading-relaxed text-ink-3">Upload your CV and see the open remote jobs that fit it. Then get ready for the one you want.</p>
        </div>
      </header>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0"><CvMatches key={user.id} ownerId={user.id} short /></div>
        <div className="space-y-8">
          <Rows title="Tools" items={CAREER_TOOLS.filter(tool => tool.href !== '/match')} />
          <Rows title="More for your search" items={MORE} />
        </div>
      </div>
    </Container>
  );
}

function Rows({ title, items }: { title: string; items: { href: string; label: string; desc: string; icon: typeof Bell }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-3 text-lg font-bold leading-tight tracking-[-0.015em] text-ink">{title}</h2>
      <Card padding="none" className="divide-y divide-line overflow-hidden">
        {items.map(({ href, label, desc, icon: Icon }) => (
          <Link key={href} href={href} className="flex min-h-[64px] items-center gap-3.5 px-4 py-3 transition-colors hover:bg-surface-2">
            <Icon className="h-5 w-5 shrink-0 text-primary-ink" strokeWidth={1.9} aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold tracking-[-0.01em] text-ink">{label}</span>
              <span className="block text-[13px] leading-snug text-ink-3">{desc}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
          </Link>
        ))}
      </Card>
    </nav>
  );
}
