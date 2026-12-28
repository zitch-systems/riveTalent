import type { Metadata } from 'next';
import { ArticleJsonLd } from '@/components/seo/ArticleJsonLd';
import { PLAN_PRICE } from '@/lib/plan-display';
import cover from '@/public/images/scenes/window-desk.jpg';
import { BlogPostShell } from '@/components/marketing/BlogPostShell';

const POST = {
  slug:          'remote-job-interview-tips',
  title:         '12 Remote Job Interview Tips That Actually Work',
  description:   'Prepare for remote job interviews with proven tips — from technical setup to answering async communication questions.',
  datePublished: '2025-01-10',
  author:        'RiveTalent AI Editorial',
  category:      'Interviews',
  readingTime:   '6 min read',
} as const;

const URL = `https://www.rivetalent.com/blog/${POST.slug}`;

export const metadata: Metadata = {
  title: `${POST.title} | RiveTalent AI`,
  description: POST.description,
  alternates: { canonical: URL },
  openGraph: { title: POST.title, description: POST.description, url: URL, type: 'article', publishedTime: POST.datePublished },
};

export default function Post() {
  const tips = [
    { n: '01', title: 'Test your setup 30 minutes early', body: 'Camera, microphone, internet, and background. Use a plain wall or a simple virtual background. Nothing kills a first impression like 10 minutes of technical issues.' },
    { n: '02', title: 'Choose a quiet, well-lit space', body: 'Face a window for natural light. Avoid sitting with a window behind you — it turns you into a silhouette. A ring light ($20–$30) is a worthwhile investment.' },
    { n: '03', title: 'Learn the company\'s remote tools', body: 'Mention Slack, Notion, Linear, Figma, or whatever tools they use in your answers. It signals you\'re already familiar with async remote work culture.' },
    { n: '04', title: 'Have specific examples ready for async communication', body: 'Most interviewers will ask "how do you communicate across time zones?" Have a concrete story: "On my last project, I would post a daily async standup in Slack with blockers clearly labeled..."' },
    { n: '05', title: 'Address the time zone question proactively', body: 'If you\'re in Nigeria (WAT, UTC+1), note that you overlap with European mornings and can accommodate 9am EST calls by being online in the evening. Show flexibility.' },
    { n: '06', title: 'Know your numbers', body: 'Research market rates on levels.fyi or Glassdoor. Know your range before they ask. Saying "I\'m targeting $60–75k" is stronger than "I\'m open to discussion."' },
  ];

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
        title="6 Remote Job Interview Tips That Actually Work"
        lead="Remote interviews are evaluated differently from in-person ones. Here are six tips that matter most."
        author={POST.author}
        datePublished={POST.datePublished}
        readingTime={POST.readingTime}
        image={cover}
        imageClassName="object-[46%_60%]"
        cta={{
          title: 'Find jobs worth interviewing for',
          description: `Browse remote jobs for free. Apply from ${PLAN_PRICE.dayPass}.`,
        }}
      >
        <ol className="space-y-4">
          {tips.map(tip => (
            <li key={tip.n} className="flex gap-4 rounded-lg border border-line bg-surface p-5 shadow-card sm:gap-6 sm:p-7">
              <span
                aria-hidden="true"
                className="w-10 shrink-0 text-[28px] font-extrabold leading-none tracking-[-0.03em] text-primary/30 tabular sm:w-12 sm:text-[34px] dark:text-primary-ink/50"
              >
                {tip.n}
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-bold leading-snug tracking-[-0.015em] text-ink sm:text-xl">{tip.title}</h2>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-3 sm:text-base">{tip.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </BlogPostShell>
    </>
  );
}
