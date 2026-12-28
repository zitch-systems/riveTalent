import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ArticleJsonLd } from '@/components/seo/ArticleJsonLd';
import { PLAN_PRICE } from '@/lib/plan-display';
import { Badge } from '@/components/ui/primitives';
import cover from '@/public/images/scenes/home-study-wide.jpg';
import { BlogPostShell } from '@/components/marketing/BlogPostShell';

const POST = {
  slug:          'best-remote-jobs-for-beginners',
  title:         'Best Remote Jobs for Beginners With No Experience',
  description:   'Entry-level remote roles that are hiring globally right now — no degree required, competitive pay, and real career growth paths.',
  datePublished: '2025-01-05',
  author:        'RiveTalent AI Editorial',
  category:      'Career',
  readingTime:   '5 min read',
} as const;

const URL = `https://www.rivetalent.com/blog/${POST.slug}`;

export const metadata: Metadata = {
  title: `${POST.title} | RiveTalent AI`,
  description: POST.description,
  alternates: { canonical: URL },
  openGraph: { title: POST.title, description: POST.description, url: URL, type: 'article', publishedTime: POST.datePublished },
};

const JOBS = [
  { title: 'Customer Support Specialist', salary: '$25,000–$45,000', skills: 'Communication, empathy, patience', why: 'Massive demand — every SaaS company needs support. Fully remote, async-friendly, and a great foot in the door at tech companies.' },
  { title: 'Content Writer', salary: '$30,000–$60,000', skills: 'Writing, research, SEO basics', why: 'Agencies and startups need content constantly. Start with one niche (tech, finance, health). Freelance first, then go full-time remote.' },
  { title: 'Virtual Assistant', salary: '$20,000–$40,000', skills: 'Organisation, email, calendar management', why: 'Executives and founders globally need VAs. Platforms like Fancy Hands, Time Etc, and Belay hire internationally.' },
  { title: 'Junior Data Analyst', salary: '$40,000–$65,000', skills: 'Excel, SQL basics, Google Sheets', why: 'A SQL course (free on Mode Analytics) is often enough. Companies want people who can pull reports and spot trends.' },
  { title: 'Social Media Manager', salary: '$35,000–$55,000', skills: 'Instagram, Twitter/X, Canva, analytics', why: 'Small businesses and creators need help. Build a portfolio by managing 2–3 accounts for free first, then charge.' },
];

export default function Post() {
  return (
    <>
      <ArticleJsonLd
        url={URL}
        title={POST.title}
        description={POST.description}
        datePublished={POST.datePublished}
        authorName={POST.author}
        authorUrl="https://www.rivetalent.com/about#editorial"
      />
      <BlogPostShell
        category={POST.category}
        title="Best Remote Jobs for Beginners With No Experience"
        lead={<>You don&rsquo;t need years of experience to work remotely. These entry-level roles are hiring globally right now — and they pay well.</>}
        author={POST.author}
        datePublished={POST.datePublished}
        readingTime={POST.readingTime}
        image={cover}
        imageClassName="object-[34%_60%] lg:object-[50%_55%]"
        cta={{
          title: 'Start your remote job search today',
          description: `Browse free. Apply from ${PLAN_PRICE.dayPass}.`,
        }}
      >
        <ol className="space-y-4">
          {JOBS.map((job, i) => (
            <li key={i} className="rounded-lg border border-line bg-surface p-5 shadow-card sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <h2 className="text-lg font-bold leading-snug tracking-[-0.015em] text-ink sm:text-xl">
                  <span className="mr-2 text-ink-4 tabular" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  {job.title}
                </h2>
                <Badge tone="primary" className="h-7 px-3 text-[13px] tabular">{job.salary}/yr</Badge>
              </div>
              <p className="mt-3 text-sm text-ink-3">
                <strong className="font-semibold text-ink-2">Skills needed:</strong> {job.skills}
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-2 sm:text-base">{job.why}</p>
              <Link
                href={`/jobs?q=${encodeURIComponent(job.title)}`}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary-ink hover:underline sm:min-h-0"
              >
                See {job.title} jobs <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </BlogPostShell>
    </>
  );
}
