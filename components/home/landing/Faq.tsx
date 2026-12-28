import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Container, SectionHeading } from '@/components/ui/primitives';
import { PLAN_PRICE, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';

const FAQS = [
  {
    q: 'Is it really free to browse?',
    a: `Yes. Browse roles and filter by category, location and date without a card. Every new account gets ${FREE_TRIAL_APPLICATIONS} free applications in its first ${FREE_TRIAL_DAYS} days; after that, a Day Pass or Pro plan unlocks application links.`,
  },
  {
    q: 'What do I get with a Day Pass vs Pro?',
    a: `The ${PLAN_PRICE.dayPass} Day Pass gives you 24 hours with up to ${DAY_PASS_APPLICATIONS} applications, every apply link and contact email, CV upload and the application tracker. Pro (${PLAN_PRICE.pro} for a month) removes the application cap, shows every employer’s name, and adds job alerts and priority support. Every plan is one payment, with no auto-renew.`,
  },
  {
    q: 'Does remote mean I can apply from any country?',
    a: 'No. Some remote jobs only hire in certain countries. We show the location provided by the job source and flag when the hiring countries are unclear. Always confirm eligibility on the employer posting.',
  },
  {
    q: 'Which features use AI?',
    a: 'AI interview prep and CV review use an AI model, with a daily limit that is higher on paid plans. Job Match, the CV score and the mock interview score your answers instantly in your browser.',
  },
  {
    q: 'Can I get paid in my local currency?',
    a: 'That depends on the employer and your contract. Check the job description or ask the employer about supported currencies, payroll and your local tax requirements.',
  },
];

export function Faq() {
  return (
    <section className="py-20 sm:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <SectionHeading eyebrow="Questions" title="Everything you need to know" />
          <p className="mt-5 text-[15px] text-ink-3">
            More answers in the <Link href="/faq" className="font-semibold text-primary-ink underline-offset-4 hover:underline">full FAQ</Link>,
            or <Link href="/contact" className="font-semibold text-primary-ink underline-offset-4 hover:underline">contact us</Link>.
          </p>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {FAQS.map((f, i) => (
            <details key={f.q} className="group py-1" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-left text-[17px] font-semibold tracking-[-0.01em] text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-ink-3 transition-[transform,background-color,color] duration-200 group-open:rotate-45 group-open:bg-navy group-open:text-white dark:group-open:bg-primary">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </span>
              </summary>
              <p className="max-w-2xl pb-6 pr-12 text-[15px] leading-relaxed text-ink-3">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
