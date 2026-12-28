// Shared frame for /blog posts: hero with category, title, lead and byline,
// a readable narrow column for the body, and the closing call to action.
// Each post keeps its own metadata and Article JSON-LD. Server-safe.
import Link from 'next/link';
import type { StaticImageData } from 'next/image';
import type { ReactNode } from 'react';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { Byline } from './Byline';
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
  image,
  imageClassName,
  cta,
  children,
}: {
  category: string;
  title: ReactNode;
  lead: ReactNode;
  author: string;
  datePublished: string;
  readingTime: string;
  /** The post's cover, as shown on the blog index. */
  image: StaticImageData;
  imageClassName?: string;
  cta: { title: ReactNode; description: ReactNode };
  children: ReactNode;
}) {
  return (
    <>
      <MarketingHero
        narrow
        size="md"
        back={{ href: '/blog', label: 'Back to blog' }}
        label={category}
        title={title}
        lead={lead}
        image={image}
        imageClassName={imageClassName}
      >
        <Byline author={author} className="mt-6">
          <time dateTime={datePublished}>{formatPostDate(datePublished)}</time>
          <span>{readingTime}</span>
        </Byline>
      </MarketingHero>

      <Container size="narrow" className="pb-14 pt-8 sm:pb-20 sm:pt-12">
        {children}
      </Container>

      <MarketingCta
        title={cta.title}
        description={cta.description}
        actions={
          <>
            <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse jobs</Link>
            <Link href="/register" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Create free account</Link>
          </>
        }
      />
    </>
  );
}
