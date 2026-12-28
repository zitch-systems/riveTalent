import type { Metadata } from 'next';
import Link from 'next/link';
import { ArticleJsonLd } from '@/components/seo/ArticleJsonLd';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';
import cover from '@/public/images/scenes/lagos-lagoon.jpg';
import { BlogPostShell } from '@/components/marketing/BlogPostShell';
import { headingIds } from '@/components/marketing/ArticleToc';

const POST = {
  slug:          'how-to-find-remote-jobs-in-nigeria',
  title:         'How to Find Remote Jobs in Nigeria in 2026',
  description:   'A complete guide to landing international remote work from Nigeria — platforms, payment methods, in-demand skills, and salary expectations.',
  datePublished: '2026-01-15',
  dateModified:  '2026-06-27',
  author:        'RiveTalent AI Editorial',
  category:      'Job Search',
  readingTime:   '8 min read',
} as const;

const URL = `https://www.rivetalent.com/blog/${POST.slug}`;

export const metadata: Metadata = {
  title: POST.title,
  description: POST.description,
  alternates: { canonical: URL },
  openGraph: { title: POST.title, description: POST.description, url: URL, type: 'article', publishedTime: POST.datePublished },
};

const SECTIONS = [
  { h: 'Why remote work is a game-changer for Nigerians', p: <>International remote roles are usually paid in US dollars, pounds or euros. For a Nigerian professional earning in naira, that can mean a big income increase. Our <Link href="/salary-guide">salary guide</Link> has indicative ranges by role and level. Companies in the US, UK, and Europe actively hire talented remote workers from Nigeria, especially in engineering, design, marketing, and finance.</> },
  { h: 'The most in-demand skills for remote work', p: 'Software engineering (React, Python, Node.js) is the highest-paying remote category. Product design (Figma, UX research) is growing fast. Digital marketing, content writing, data analysis, and customer success are accessible entry points that don\'t require a CS degree.' },
  { h: 'Best platforms to find remote jobs', p: 'RiveTalent AI collects remote jobs from companies’ own hiring boards and from job feeds. We Work Remotely, Remote.co and Remotive also list remote positions. LinkedIn remote filter and Greenhouse/Lever ATS boards at specific companies are excellent sources for mid-to-senior roles.' },
  { h: 'How to get paid internationally', p: 'Wise (TransferWise) is the most popular option — low fees, fast transfers to Nigerian bank accounts. Grey, Geegpay, and Chipper Cash are built specifically for African remote workers. Some employers will also set you up on Deel or Remote.com for payroll compliance.' },
  { h: 'How to stand out as a Nigerian applicant', p: 'Competition is global, so quality matters. Build a strong GitHub profile or portfolio. Write a compelling cover letter that addresses timezone availability and your communication tools (Slack, Zoom, Notion). List your current time zone (WAT, UTC+1) — it overlaps with European morning hours, which is a genuine advantage.' },
  { h: 'Your first step', p: `Start by browsing RiveTalent AI for free. When you're ready to apply, a Day Pass at ${PLAN_PRICE.dayPass} gives you 24 hours of apply links and contact emails, with up to ${DAY_PASS_APPLICATIONS} applications. Go all-in with Pro at ${PLAN_PRICE.pro}/month for unlimited applications, employer names and job alerts.` },
];

export default function Post() {
  const ids = headingIds(SECTIONS.map(s => s.h));
  return (
    <>
      <ArticleJsonLd
        url={URL}
        title={POST.title}
        description={POST.description}
        datePublished={POST.datePublished}
        dateModified={POST.dateModified}
        authorName={POST.author}
        authorUrl="https://www.rivetalent.com/about#editorial"
      />
      <BlogPostShell
        category={POST.category}
        title="How to Find Remote Jobs in Nigeria in 2026"
        lead={<>Remote work has transformed what&rsquo;s possible for Nigerian professionals. Here&rsquo;s everything you need to know to land an international remote role from anywhere in Nigeria.</>}
        author={POST.author}
        datePublished={POST.datePublished}
        readingTime={POST.readingTime}
        image={cover}
        imageClassName="object-[50%_40%]"
        cta={{
          title: 'Ready to start your remote career?',
          description: `Browse remote jobs for free. Access from ${PLAN_PRICE.dayPass}.`,
        }}
      >
        <article className="prose max-w-none dark:prose-invert prose-h2:mb-3 prose-h2:mt-12 prose-h2:scroll-mt-28 prose-h2:text-[1.5rem] prose-h2:font-extrabold prose-h2:leading-tight prose-p:text-[17px] prose-p:leading-[1.8] [&>section:first-child>h2]:mt-0">
          {SECTIONS.map((section, i) => (
            <section key={i}>
              <h2 id={ids[i]}>{section.h}</h2>
              <p>{section.p}</p>
            </section>
          ))}
        </article>
      </BlogPostShell>
    </>
  );
}
