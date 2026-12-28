import Link from 'next/link';
import Image from 'next/image';
import homeStudy from '@/public/images/scenes/home-study.jpg';
import { Container } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

// What happens after you find a role: the real order of work, each step tied
// to the Rive AI tool that does it. Copy describes what each tool does today.
const STEPS = [
  { title: 'Check your fit',        href: '/match',         body: 'Upload your CV and Job Match shows open remote jobs that fit, with reasons and gaps.' },
  { title: 'Shape your CV',         href: '/cv',            body: 'CV Builder rebuilds your CV, for one job or in general. Download it as PDF or Word.' },
  { title: 'Write the letter',      href: '/cover-letters', body: 'Get a letter for one job, written from your own CV. Edit it before you send.' },
  { title: 'Apply and keep track',  href: '/how-it-works',  body: 'Unlock the application link with a Day Pass or Pro, apply on the employer’s site, and follow it in your dashboard.' },
  { title: 'Practise the interview', href: '/interview-prep',
    body: <>Get likely questions for the role, then practise in a <Link href="/interview" className="relative z-10 font-semibold text-ink underline decoration-line-strong decoration-2 underline-offset-4 hover:decoration-primary">mock interview</Link> with feedback on every answer.</> },
];

export function CareerTools() {
  return (
    <section id="career-tools" aria-labelledby="tools-title" className="scroll-mt-20 bg-surface py-14 sm:py-24 dark:bg-night-900">
      <Container className="grid gap-y-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1fr)] lg:items-center lg:gap-x-20">
        <div className="lg:col-start-2">
          <h2 id="tools-title" className="text-display-2 font-extrabold text-ink"><span className="block">Found a good one? </span>Five steps to the interview.</h2>
          <p className="mt-3 text-base leading-relaxed text-ink-3 sm:mt-4 sm:text-md">
            Use each Rive AI tool free once a day with your account, or 20 times a day with a Day Pass or Pro.
          </p>
          <p className="mt-2 flex flex-wrap gap-x-6">
            <Link href="/rive-ai" className="inline-flex min-h-11 items-center font-semibold text-primary-ink underline-offset-4 hover:underline">Upload your CV to Rive AI</Link>
            <Link href="/courses" className="inline-flex min-h-11 items-center font-semibold text-primary-ink underline-offset-4 hover:underline">Free courses</Link>
          </p>
        </div>

        <div aria-hidden="true" className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Image
            src={homeStudy}
            alt=""
            placeholder="blur"
            sizes="(min-width: 1024px) 500px, 100vw"
            className="aspect-[5/4] h-auto w-full rounded-xl object-cover object-[50%_72%] lg:aspect-[4/5]"
          />
        </div>

        <ol className="lg:col-start-2">
          {STEPS.map(({ title, href, body }, i) => (
            <li key={title} className={cn('group relative flex gap-4 py-4 sm:gap-5 sm:py-5', i > 0 && 'border-t border-line')}>
              <span aria-hidden="true" className="tabular w-6 shrink-0 text-xl font-extrabold leading-[1.3] text-primary-ink sm:w-8 sm:text-2xl sm:leading-[1.15]">{i + 1}</span>
              <div className="min-w-0">
                <h3 className="text-md font-bold tracking-[-0.015em] text-ink sm:text-lg">
                  <Link href={href} className="after:absolute after:inset-0 group-hover:text-primary-ink">{title}</Link>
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
