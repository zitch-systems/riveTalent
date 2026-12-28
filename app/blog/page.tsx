import type { Metadata } from 'next';
import Link from 'next/link';
import Image, { type StaticImageData } from 'next/image';
import lagosLagoon from '@/public/images/scenes/lagos-lagoon.jpg';
import windowDesk from '@/public/images/scenes/window-desk.jpg';
import homeStudy from '@/public/images/scenes/home-study-wide.jpg';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { formatPostDate } from '@/components/marketing/BlogPostShell';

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
  'how-to-find-remote-jobs-in-nigeria': lagosLagoon,
  'remote-job-interview-tips': windowDesk,
  'best-remote-jobs-for-beginners': homeStudy,
};

export default function BlogPage() {
  const [featured, ...rest] = POSTS;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BLOG_JSONLD).replace(/</g, '\\u003c') }}
      />

      <MarketingHero title="Remote work blog" lead="Tips, guides, and resources for landing your remote career." />

      <MarketingSection className="pt-0 sm:pt-0">
        {featured && <FeaturedPost post={featured} />}
        <ul className="mt-9 grid gap-9 sm:mt-14 sm:grid-cols-2 sm:gap-x-8">
          {rest.map(post => (
            <li key={post.slug}><PostRow post={post} /></li>
          ))}
        </ul>
      </MarketingSection>

      <MarketingCta
        title="Ready to start applying?"
        description={`Create a free account to save roles, use the career tools and make ${FREE_TRIAL_APPLICATIONS} free applications in your first ${FREE_TRIAL_DAYS} days.`}
      />
    </>
  );
}

type Post = typeof POSTS[number];

function PostMeta({ post, className }: { post: Post; className?: string }) {
  return (
    <p className={className}>
      <span className="font-semibold">{post.category}</span>
      <time dateTime={post.date}>{formatPostDate(post.date)}</time>
      <span>{post.readTime}</span>
    </p>
  );
}

// The newest post: its cover with the title on it. Edge to edge on phones.
function FeaturedPost({ post }: { post: Post }) {
  return (
    <article className="group relative isolate -mx-5 flex min-h-[400px] flex-col justify-end overflow-hidden bg-navy text-white sm:mx-0 sm:min-h-[460px] sm:rounded-xl">
      <Image
        src={COVERS[post.slug]}
        alt=""
        placeholder="blur"
        fill
        loading="eager"
        fetchPriority="high"
        sizes="(min-width: 1200px) 1136px, (min-width: 640px) 94vw, 170vw"
        className="-z-10 object-cover object-[52%_center] transition-transform duration-700 ease-out group-hover:scale-[1.02] motion-reduce:transition-none"
      />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0a1428]/95 via-[#0a1428]/65 via-45% to-transparent to-85%" />
      <div className="p-5 pt-40 sm:p-9">
        <PostMeta post={post} className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/90" />
        <h2 className="mt-2 max-w-[22ch] text-balance text-display-2 font-extrabold">
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-white">
            {post.cardTitle ?? post.title}
          </Link>
        </h2>
        <p className="mt-3 max-w-[62ch] text-pretty text-base leading-relaxed text-white/85 sm:text-md">{post.excerpt}</p>
      </div>
    </article>
  );
}

function PostRow({ post }: { post: Post }) {
  return (
    <article className="group relative">
      <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-surface-3">
        <Image
          src={COVERS[post.slug]}
          alt=""
          placeholder="blur"
          fill
          sizes="(min-width: 1200px) 552px, (min-width: 640px) 46vw, 92vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </div>
      <PostMeta post={post} className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-4" />
      <h2 className="mt-1.5 text-balance text-xl font-extrabold leading-snug tracking-[-0.025em] text-ink transition-colors group-hover:text-primary-ink">
        <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-primary focus-visible:after:ring-offset-4 focus-visible:after:ring-offset-canvas">
          {post.cardTitle ?? post.title}
        </Link>
      </h2>
      <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-ink-3">{post.excerpt}</p>
    </article>
  );
}
