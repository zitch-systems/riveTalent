import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, BookOpen, CircleHelp, FileText } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { IconBadge, cardVariants } from '@/components/ui/primitives';
import { UnlinkedArt } from '@/components/brand/Illustrations';
import { StatusJobSearch, StatusScreen } from '@/components/system/StatusScreen';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: '404 – Page Not Found' };

// Public pages people most often need after a dead link.
const HELPFUL_LINKS = [
  { href: '/cv',           label: 'Career tools',    desc: 'CV builder, cover letters, interview prep', icon: FileText },
  { href: '/resources',    label: 'Career resources', desc: 'Guides on CVs, interviews and more', icon: BookOpen },
  { href: '/faq',          label: 'Help and FAQ',    desc: 'Answers about plans and tools',      icon: CircleHelp },
];

// Server-rendered with no client JS: the search is a plain GET form to /jobs.
export default function NotFound() {
  return (
    <StatusScreen
      art={<UnlinkedArt className="h-[120px]" />}
      eyebrow="Error 404"
      title="We can’t find that page"
      description="The link may be broken, or the page may have moved. Search for a role, or pick up from one of the links below."
    >
      <StatusJobSearch id="not-found-search" className="mt-8" />

      <div className="mt-3 flex w-full flex-col gap-1 sm:w-auto sm:flex-row sm:justify-center sm:gap-2">
        <Link href="/jobs" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
          Browse all jobs
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
          Go home
        </Link>
      </div>

      <nav aria-labelledby="not-found-links" className="mt-12 w-full max-w-2xl text-left">
        <h2 id="not-found-links" className="text-center text-[13px] font-semibold text-ink-3">
          Or pick up from one of these
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {HELPFUL_LINKS.map(({ href, label, desc, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  cardVariants({ variant: 'interactive', padding: 'none' }),
                  'group flex h-full items-center gap-3 p-4 sm:flex-col sm:items-start sm:gap-4 sm:p-5',
                )}
              >
                <IconBadge tone="primary" size="sm"><Icon strokeWidth={1.9} /></IconBadge>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                    {label}
                    <ArrowRight className="h-3.5 w-3.5 text-ink-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-primary-ink motion-reduce:transition-none" aria-hidden="true" />
                  </span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-ink-3">{desc}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <p className="mt-8 text-[13px] leading-relaxed text-ink-3">
        Did a link on our site bring you here?{' '}
        <Link href="/contact" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
          Report the broken link
        </Link>
      </p>
    </StatusScreen>
  );
}
