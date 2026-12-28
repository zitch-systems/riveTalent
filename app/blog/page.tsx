import type { Metadata } from 'next';
import Link from 'next/link';
import Image, { type StaticImageData } from 'next/image';
import { ArrowRight, Clock, Newspaper } from 'lucide-react';
import developerImg from '@/public/images/talent-developer.jpg';
import interviewImg from '@/public/images/interview-call.jpg';
import homeOfficeImg from '@/public/images/home-office.jpg';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { Badge } from '@/components/ui/primitives';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { formatPostDate } from '@/components/marketing/BlogPostShell';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Blog — Remote Work & Job Search Guides for African Professionals',
  description: 'Guides and tips for finding remote jobs, landing interviews, and building a remote career from Nigeria, Kenya, South Africa and across Africa.',
  // Self-canonical. Without this the page inherited the root metadataBase
  // and (previously) the homepage canonical, telling Google /blog was a
  // duplicate of /. Now it points at itself.
  alternates: { canonical: 'https://www.rivetalent.com/blog' },
  openGraph: {
    title: 'RiveTalent AI Blog — Remote Work & Job Search Guides for African Professionals',
    description: 'Guides and tips for finding remote jobs, landing interviews, and building a remote career from Nigeria, Kenya, South Africa and across Africa.',
    url: 'https://www.rivetalent.com/blog',
    type: 'website',
  },
};

const POSTS = [
  {
    slug: 'how-to-find-remote-jobs-in-nigeria',
    title: 'How to Find Remote Jobs in Nigeria in 2026',
    excerpt: 'A complete guide to landing international remote work from Nigeria — including the best platforms, how to get paid, and which skills are most in demand.',
    date: '2026-01-15',
    readTime: '8 min read',
    category: 'Job Search',
  },
  {
    slug: 'remote-job-interview-tips',
    title: '12 Remote Job Interview Tips That Actually Work',
    // The article has six tips, so the card says so. `title` still feeds the
    // Blog JSON-LD headline and changes with the post's metadata.
    cardTitle: '6 Remote Job Interview Tips That Actually Work',
    excerpt: 'Video interviews are different from in-person ones. Here\'s how to prepare your setup, answer common remote-specific questions, and stand out.',
    date: '2026-01-10',
    readTime: '6 min read',
    category: 'Interviews',
  },
  {
    slug: 'best-remote-jobs-for-beginners',
    title: 'Best Remote Jobs for Beginners With No Experience',
    excerpt: 'You don\'t need years of experience to work remotely. These entry-level remote roles are hiring globally right now — and they pay well.',
    date: '2026-01-05',
    readTime: '5 min read',
    category: 'Career',
  },
];

const BLOG_JSONLD = {
  '@context': 'https://schema.org',
  '@type': 'Blog',
  '@id': 'https://www.rivetalent.com/blog#blog',
  name: 'RiveTalent AI Blog',
  url: 'https://www.rivetalent.com/blog',
  description: 'Tips for finding remote jobs, landing interviews, and building a remote career from anywhere in the world.',
  publisher: { '@type': 'Organization', name: 'RiveTalent AI', url: 'https://www.rivetalent.com' },
  blogPost: POSTS.map(p => ({
    '@type': 'BlogPosting',
    headline: p.title,
    url: `https://www.rivetalent.com/blog/${p.slug}`,
    datePublished: p.date,
    articleSection: p.category,
  })),
};

// Decorative cover photos (stock, see public/images/CREDITS.md). They
// illustrate the topic only and are never presented as members.
const COVERS: Record<string, StaticImageData> = {
  'how-to-find-remote-jobs-in-nigeria': developerImg,
  'remote-job-interview-tips': interviewImg,
  'best-remote-jobs-for-beginners': homeOfficeImg,
};

export default function BlogPage() {
  const [featured, ...rest] = POSTS;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BLOG_JSONLD).replace(/</g, '\\u003c') }}
      />

      <MarketingHero
        pill="RiveTalent AI blog"
        pillIcon={<Newspaper />}
        title="Remote work blog"
        lead="Tips, guides, and resources for landing your remote career."
      />

      <MarketingSection className="pt-4 sm:pt-6">
        <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
          {featured && <PostCard post={featured} featured className="lg:col-span-2" />}
          {rest.map(post => <PostCard key={post.slug} post={post} />)}
        </div>
      </MarketingSection>

      <MarketingCta
        title="Ready to start applying?"
        description={`Create a free account to save roles, use the career tools and make ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days.`}
      />
    </>
  );
}

function PostCard({ post, featured = false, className }: { post: typeof POSTS[number]; featured?: boolean; className?: string }) {
  const cover = COVERS[post.slug];
  return (
    <article
      className={cn(
        'group flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-card transition-[box-shadow,border-color] duration-200 hover:border-line-strong hover:shadow-raised',
        featured && 'lg:grid lg:grid-cols-[1.1fr_1fr]',
        className,
      )}
    >
      {cover && (
        <Link href={`/blog/${post.slug}`} tabIndex={-1} aria-hidden="true" className="relative block overflow-hidden bg-mist">
          <Image
            src={cover}
            alt=""
            placeholder="blur"
            sizes={featured ? '(min-width: 1024px) 620px, 100vw' : '(min-width: 1024px) 560px, 100vw'}
            className={cn(
              'h-auto w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
              featured ? 'aspect-[16/9] lg:aspect-auto lg:h-full' : 'aspect-[16/9]',
            )}
          />
        </Link>
      )}
      <div className={cn('flex flex-1 flex-col p-6 sm:p-7', featured && 'lg:justify-center lg:p-10')}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-ink-4">
          <Badge tone="primary">{post.category}</Badge>
          <time dateTime={post.date}>{formatPostDate(post.date)}</time>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{post.readTime}</span>
        </div>
        <h2 className={cn('mt-4 font-extrabold tracking-[-0.02em] text-ink', featured ? 'text-display-3' : 'text-xl leading-snug')}>
          <Link href={`/blog/${post.slug}`} className="transition-colors hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            {post.cardTitle ?? post.title}
          </Link>
        </h2>
        <p className={cn('mt-3 leading-relaxed text-ink-3', featured ? 'text-fluid-lead' : 'text-[15px]')}>
          {post.excerpt}
        </p>
        <Link
          href={`/blog/${post.slug}`}
          className="mt-6 inline-flex min-h-[44px] items-center gap-1.5 self-start text-sm font-semibold text-primary-ink hover:underline sm:min-h-0"
        >
          Read article <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
