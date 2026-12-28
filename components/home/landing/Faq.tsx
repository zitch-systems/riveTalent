import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { PLAN_PRICE, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, DAY_PASS_APPLICATIONS } from '@/lib/plan-display';

const FAQS = [
  {
    q: 'Is it really free to browse?',
    a: `Yes. Browse roles and filter by category, location and date without a card. Every new account gets ${FREE_TRIAL_APPLICATIONS} free applications in its first ${FREE_TRIAL_DAYS} days; after that, a Day Pass or Pro plan unlocks application links.`,
  },
  {
    q: 'What do I get with a Day Pass vs Pro?',
    a: `The ${PLAN_PRICE.dayPass} Day Pass gives you 24 hours with up to ${DAY_PASS_APPLICATIONS} applications, every apply link and contact email, a place to keep your CV file and the application tracker. Pro (${PLAN_PRICE.pro} for a month) removes the application cap, shows every employer’s name, and adds job alerts and priority support. Every plan is one payment, with no auto-renew.`,
  },
  {
    q: 'Does remote mean I can apply from any country?',
    a: 'No. Some remote jobs only hire in certain countries. We show the location provided by the job source and flag when the hiring countries are unclear. Always confirm eligibility on the employer posting.',
  },
  {
    q: 'Which features use AI?',
    a: 'The Rive AI tools (Job Match, CV Builder, Cover Letters, Mock Interview and Interview Prep) use an AI model, and so does the CV review on your profile. Free accounts get each once a day, and can have a CV read 3 times a day. A Day Pass or Pro gives 20 a day.',
  },
  {
    q: 'Can I get paid in my local currency?',
    a: 'That depends on the employer and your contract. Check the job description or ask the employer about supported currencies, payroll and your local tax requirements.',
  },
];

export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="pb-14 sm:pb-24">
      <Container className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div>
          <h2 id="faq-title" className="text-display-2 font-extrabold text-ink">Before you start</h2>
          <p className="mt-3 text-base leading-relaxed text-ink-3 sm:mt-4">
            More answers in the <Link href="/faq" className="font-semibold text-primary-ink underline decoration-primary/30 decoration-2 underline-offset-4 hover:decoration-primary">full FAQ</Link>,
            or <Link href="/contact" className="font-semibold text-primary-ink underline decoration-primary/30 decoration-2 underline-offset-4 hover:decoration-primary">contact us</Link>.
          </p>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {FAQS.map(f => (
            <details key={f.q} className="group">
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-5 py-3.5 text-left text-base font-semibold leading-snug tracking-[-0.01em] text-ink marker:hidden sm:min-h-[72px] sm:text-md [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus className="h-5 w-5 shrink-0 text-ink-4 transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-2xl pb-6 pr-8 text-[15px] leading-relaxed text-ink-3">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
