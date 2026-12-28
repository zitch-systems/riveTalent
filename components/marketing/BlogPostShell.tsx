// Shared frame for /blog posts: hero with category, title, lead and byline,
// a readable narrow column for the body, and the closing call to action.
// Each post keeps its own metadata and Article JSON-LD. Server-safe.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, Calendar, Clock, Newspaper } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { LogoMark } from '@/components/brand/Logo';
import { MarketingHero } from './MarketingHero';
import { MarketingCta } from './MarketingCta';

export function formatPostDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function BlogPostShell({
  category,
  title,
  lead,
  author,
  datePublished,
  readingTime,
  cta,
  children,
}: {
  category: string;
  title: ReactNode;
  lead: ReactNode;
  author: string;
  datePublished: string;
  readingTime: string;
  cta: { title: ReactNode; description: ReactNode };
  children: ReactNode;
}) {
  return (
    <>
      <MarketingHero
        narrow
        size="md"
        back={{ href: '/blog', label: 'Back to blog' }}
        pill={category}
        pillIcon={<Newspaper />}
        title={title}
        lead={lead}
      >
        <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-6 text-sm text-ink-3">
          <span className="inline-flex items-center gap-2.5">
            <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full bg-navy dark:bg-surface-3">
              <LogoMark tone="dark" title="" className="h-[11px]" />
            </span>
            <span>
              By{' '}
              <a href="/about#editorial" className="font-semibold text-ink underline-offset-4 hover:text-primary-ink hover:underline">
                {author}
              </a>
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-ink-4" aria-hidden="true" />
            <time dateTime={datePublished}>{formatPostDate(datePublished)}</time>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-ink-4" aria-hidden="true" />
            {readingTime}
          </span>
        </div>
      </MarketingHero>

      <Container size="narrow" className="pb-16 sm:pb-24">
        {children}
      </Container>

      <MarketingCta
        title={cta.title}
        description={cta.description}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
              Browse jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/register" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
              Create free account
            </Link>
          </>
        }
      />
    </>
  );
}
