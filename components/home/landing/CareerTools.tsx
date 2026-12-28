import Link from 'next/link';
import Image from 'next/image';
import homeStudy from '@/public/images/scenes/home-study.jpg';
import { Container, AIBadge, MatchRing } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

// What happens after you find a role: the real order of work, each step tied
// to the tool that does it. Copy describes what each tool does today; of
// these, only Interview Prep calls an AI model, so only it carries the badge.
const STEPS = [
  { title: 'Check your fit',        href: '/match',         body: 'Job Match reads the job description against your skills: what matches, what’s close, what’s missing.' },
  { title: 'Shape your CV',         href: '/cv',            body: 'CV Builder scores your CV as you write and shows what to fix.' },
  { title: 'Write the letter',      href: '/cover-letters', body: 'Pick a tone, add your key points, and edit from a clean first draft.' },
  { title: 'Apply and keep track',  href: '/how-it-works',  body: 'Unlock the application link with a Day Pass or Pro, apply on the employer’s site, and follow it in your dashboard.' },
  { title: 'Practise the interview', href: '/interview-prep', ai: true,
    body: <>Get likely questions for the role, then rehearse in a <Link href="/interview" className="relative z-10 font-semibold text-ink underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-primary">timed mock interview</Link>.</> },
];

export function CareerTools() {
  return (
    <section id="career-tools" aria-labelledby="tools-title" className="scroll-mt-20 bg-surface py-14 sm:py-24 dark:bg-night-900">
      <Container className="grid gap-y-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] lg:items-center lg:gap-x-20">
        <div className="lg:col-start-2">
          <h2 id="tools-title" className="text-display-2 font-extrabold text-ink"><span className="block">Found a good one? </span>Five steps to the interview.</h2>
          <p className="mt-3 text-base leading-relaxed text-ink-3 sm:mt-4 sm:text-md">
            The tools work on the job in front of you, and they’re free with your account. Paid plans raise your daily AI limits.
          </p>
        </div>

        <div aria-hidden="true" className="relative mb-9 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mb-0">
          <Image
            src={homeStudy}
            alt=""
            placeholder="blur"
            sizes="(min-width: 1024px) 500px, 100vw"
            className="aspect-[5/4] h-auto w-full rounded-xl object-cover object-[50%_72%] lg:aspect-[4/5]"
          />
          <div className="absolute -bottom-9 left-4 right-4 flex items-center gap-4 rounded-lg border border-line bg-surface p-4 shadow-float sm:left-auto sm:right-6 sm:w-[340px] lg:-right-8 lg:bottom-10 dark:bg-night-800">
            <MatchRing value={84} size={72} />
            <div className="min-w-0 text-[13px]">
              <p className="font-bold text-ink">Your match for this role</p>
              <Skills tone="text-success-ink" label="Matched" value="React, TypeScript" />
              <Skills tone="text-warning-ink" label="Close" value="Next.js" />
              <Skills tone="text-danger-ink" label="Missing" value="GraphQL" />
            </div>
          </div>
        </div>

        <ol className="lg:col-start-2">
          {STEPS.map(({ title, href, body, ai }, i) => (
            <li key={title} className={cn('group relative flex gap-4 py-4 sm:gap-5 sm:py-5', i > 0 && 'border-t border-line')}>
              <span aria-hidden="true" className="tabular w-6 shrink-0 text-xl font-extrabold leading-[1.3] text-primary-ink sm:w-8 sm:text-2xl sm:leading-[1.15]">{i + 1}</span>
              <div className="min-w-0">
                <h3 className="flex flex-wrap items-center gap-2 text-md font-bold tracking-[-0.015em] text-ink sm:text-lg">
                  <Link href={href} className="after:absolute after:inset-0 group-hover:text-primary-ink">{title}</Link>
                  {ai && <AIBadge size="sm" />}
                </h3>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-3">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

function Skills({ tone, label, value }: { tone: string; label: string; value: string }) {
  return <p className="mt-0.5 truncate text-ink-3"><span className={cn('font-semibold', tone)}>{label}</span> {value}</p>;
}
