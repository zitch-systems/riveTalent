import { Search, Wand2, Send } from 'lucide-react';
import { Container, SectionHeading } from '@/components/ui/primitives';

const STEPS = [
  {
    icon: Search,
    title: 'Search and shortlist',
    body: 'Browse free. Filter by role, category, work arrangement and location, and save the roles worth a closer look.',
  },
  {
    icon: Wand2,
    title: 'Check your fit and tailor',
    body: 'Compare your skills with the job description, then shape your CV and cover letter for that role.',
  },
  {
    icon: Send,
    title: 'Apply and track',
    body: 'Unlock the application link with a Day Pass or Pro, apply on the employer’s site, and follow every application in your dashboard.',
  },
];

export function HowItWorks() {
  return (
    <section className="relative overflow-hidden bg-surface py-20 sm:py-28 dark:bg-night-900">
      <Container>
        <SectionHeading align="center" eyebrow="How it works" title="From first search to signed offer" />
        <div className="relative mt-14">
          {/* Connecting line, outside the list so the <ol> holds only <li>s */}
          <div aria-hidden="true" className="absolute left-[16.66%] right-[16.66%] top-7 hidden h-px bg-gradient-to-r from-transparent via-line-strong to-transparent md:block" />
          <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <li key={title} className="relative flex flex-col items-center text-center">
                <span className="relative grid h-14 w-14 place-items-center rounded-[16px] bg-navy text-white shadow-raised ring-8 ring-surface dark:bg-brand-600 dark:ring-night-900">
                  <Icon className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
                  <span className="absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-[12px] font-bold text-white ring-4 ring-surface dark:ring-night-900">{i + 1}</span>
                </span>
                <h3 className="mt-6 text-lg font-bold tracking-[-0.015em] text-ink">{title}</h3>
                <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-ink-3">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
