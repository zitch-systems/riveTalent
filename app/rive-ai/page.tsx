// app/rive-ai/page.tsx — Rive AI: what it does for visitors, the tool itself
// for members (components/rive/RiveHub.tsx).
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import blueDesks from '@/public/images/scenes/blue-desks.jpg';
import { DocumentArt, InterviewArt, SavedArt, SearchArt } from '@/components/brand/Illustrations';
import { MarketingCta } from '@/components/marketing/MarketingCta';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { RiveHub } from '@/components/rive/RiveHub';
import { BreadcrumbJsonLd } from '@/components/seo/BreadcrumbJsonLd';
import { buttonVariants } from '@/components/ui/Button';
import { PLAN_PRICE } from '@/lib/plan-display';
import { RIVE_LIMITS } from '@/lib/rive/types';

export const dynamic = 'force-static';

const URL = 'https://www.rivetalent.com/rive-ai';
const TITLE = 'Rive AI: match your CV with remote jobs';
const DESCRIPTION = 'Upload your CV and see the open remote jobs that fit it. Rive AI also rebuilds your CV, writes a cover letter and holds a mock interview.';

export const metadata: Metadata = {
  title: TITLE, description: DESCRIPTION, alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, type: 'website' },
};

const JOIN = '/register?next=/rive-ai';

/** In the order people use them, so the numbers mean something. */
const STEPS: { title: string; body: string; art: ReactNode }[] = [
  { title: 'See which jobs fit', body: 'Upload your CV as a PDF, Word file or photo. Rive AI compares it with open remote jobs that hire where you live, and tells you why each one fits and what is missing.', art: <SearchArt spark className="h-24 sm:h-28" /> },
  { title: 'Rebuild your CV', body: 'It rewrites your CV in clear, strong sentences, for one job or for all of them. You see what changed and decide. Then download it as PDF or Word.', art: <DocumentArt spark className="h-24 sm:h-28" /> },
  { title: 'Write the cover letter', body: 'A short letter for the job you picked, built from your real experience. Choose the tone, change what you like and copy it.', art: <SavedArt spark className="h-24 sm:h-28" /> },
  { title: 'Practise the interview', body: 'Rive AI asks six questions about the job and reacts to your answers. You get a score, one thing to improve and a better example each time.', art: <InterviewArt spark className="h-24 sm:h-28" /> },
];

const PROMISES = [
  { title: 'It does not make things up', body: 'Employers, job titles and dates are copied from your CV. A number or tool that is not in it is left out, and Rive AI asks you about it instead.' },
  { title: 'We don’t store your file', body: 'Our AI provider reads it once. The result stays in your browser until you delete it.' },
  { title: 'You are in charge', body: 'Rive AI never applies for you or writes to an employer. It prepares, you decide.' },
];

export default function RiveAiPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: 'Home', href: '/' }, { name: 'Rive AI', href: '/rive-ai' }]} />
      <RiveHub visitor={<Visitor />} />
    </>
  );
}

function Visitor() {
  return (
    <>
      <MarketingHero
        title="Upload your CV. See the jobs that fit."
        lead="Rive AI reads your CV, finds open remote jobs that hire where you live, and helps you get ready for them."
        image={blueDesks}
        actions={
          <>
            <Link href={JOIN} className={buttonVariants({ size: 'lg' })}>Create a free account</Link>
            <Link href="/login?next=/rive-ai" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Log in</Link>
          </>
        }
      />
      <MarketingSection aria-labelledby="rive-steps" className="pt-10 sm:pt-20">
        <h2 id="rive-steps" className="max-w-[18ch] text-balance text-display-2 font-extrabold text-ink">From your CV to the interview</h2>
        <ol className="mt-4 divide-y divide-line sm:mt-8">
          {STEPS.map(({ title, body, art }, i) => (
            <li key={title} className="grid items-center gap-x-10 gap-y-5 py-8 sm:grid-cols-[minmax(0,1fr)_200px] sm:py-10">
              <div>
                <h3 className="flex items-baseline gap-3 text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">
                  <span className="tabular text-primary-ink" aria-hidden="true">{i + 1}</span>{title}
                </h3>
                <p className="mt-2 max-w-[60ch] text-base leading-relaxed text-ink-3">{body}</p>
              </div>
              <div className="order-first sm:order-none sm:justify-self-center">{art}</div>
            </li>
          ))}
        </ol>
      </MarketingSection>
      <MarketingSection tone="surface" aria-labelledby="rive-promises">
        <h2 id="rive-promises" className="max-w-[20ch] text-balance text-display-2 font-extrabold text-ink">Your CV, told truthfully</h2>
        <dl className="mt-8 grid gap-8 sm:grid-cols-3">
          {PROMISES.map(({ title, body }) => (
            <div key={title}>
              <dt className="text-lg font-bold tracking-[-0.015em] text-ink">{title}</dt>
              <dd className="mt-2 text-base leading-relaxed text-ink-3">{body}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-10 max-w-[64ch] border-t border-line pt-6 text-base leading-relaxed text-ink-2">
          Free accounts use each tool once a day. With a {PLAN_PRICE.dayPass} Day Pass or Pro it is {RIVE_LIMITS.match.paid} times a day.
        </p>
      </MarketingSection>
      <MarketingCta
        title="Start with the CV you have"
        description="An old one is fine. A photo of the page works too."
        actions={<Link href={JOIN} className={buttonVariants({ size: 'lg' })}>Create a free account</Link>}
      />
    </>
  );
}
