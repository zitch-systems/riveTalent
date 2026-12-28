// app/faq/page.tsx — FAQ with JSON-LD FAQPage schema (rich Google result).
import type { Metadata } from 'next';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import glassRoof from '@/public/images/scenes/glass-roof.jpg';
import { PLAN_PRICE, DAY_PASS_APPLICATIONS, FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { RIVE_LIMITS } from '@/lib/rive/types';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { ChipRow } from '@/components/marketing/ChipRow';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: 'Frequently asked questions about RiveTalent AI — pricing, payments, AI tools, application tracking, and remote work from Africa.',
  alternates: { canonical: `${BASE}/faq` },
};

type Topic = 'pricing' | 'remote-work' | 'career-tools' | 'about-us';

// Daily limits for the AI tools, as enforced per user in the app/api/ai
// routes. Reading a CV has its own limit (RIVE_LIMITS.read).
const AI_FREE_PER_DAY = 1;
const AI_PAID_PER_DAY = 20;

// `topic` only groups the questions on the page; the FAQPage JSON-LD below
// still lists every question and answer in this order.
const FAQS: { q: string; a: string; topic: Topic }[] = [
  {
    topic: 'pricing',
    q: 'Is RiveTalent AI free to use?',
    a: `Yes. Browsing remote jobs and saving favourites are free, and so is each Rive AI tool once a day. A free account also includes ${FREE_TRIAL_APPLICATIONS} applications in your first ${FREE_TRIAL_DAYS} days. After that, the Day Pass (${PLAN_PRICE.dayPass}) gives you 24 hours of apply links and contact emails with up to ${DAY_PASS_APPLICATIONS} applications, and it doesn’t auto-renew. Pro Monthly (${PLAN_PRICE.pro}) or Pro Annual (${PLAN_PRICE.proAnnual}) add unlimited applications, company names and job alerts.`,
  },
  {
    topic: 'remote-work',
    q: 'How do I get paid by remote employers?',
    a: 'Most remote companies pay via Wise (TransferWise), Deel, Remote.com, Geegpay, Grey, Chipper Cash, or Payoneer. These route USD / GBP / EUR into your local Nigerian, Kenyan, South African, or Ghanaian bank account. For full-time roles, the employer typically uses Deel or Remote.com which handles payroll, contracts, and benefits for you.',
  },
  {
    topic: 'remote-work',
    q: 'Will US / UK / EU companies actually hire from Africa?',
    a: 'Yes — and increasingly so. Companies like Stripe, GitLab, Toptal, Andela, Automattic, and hundreds of YC-funded startups regularly hire from Nigeria, Kenya, South Africa, Ghana, Egypt, and Morocco. The key signals: clear written English, demonstrated output (portfolio / GitHub), and timezone overlap with the team’s core hours.',
  },
  {
    topic: 'remote-work',
    q: 'How are jobs sourced?',
    a: 'We aggregate from public job APIs (Remotive, RemoteOK, Arbeitnow, Working Nomads, Himalayas, Jobicy, Findwork and SerpApi-backed Google Jobs) and direct company ATS boards such as Greenhouse, Lever, Ashby and Workable. The feeds are pulled daily and company boards are re-checked through the day, so listings refresh automatically several times a day. Duplicates are filtered out, and listings that stop appearing in their source are retired.',
  },
  {
    topic: 'career-tools',
    q: 'What is Rive AI?',
    a: 'Rive AI is the name for our AI career tools. Job Match finds open remote jobs that fit your CV, with reasons and gaps. CV Builder rebuilds your CV. Cover Letters writes a letter for one job. Mock Interview asks six questions with feedback on every answer and a final report. Interview Prep lists likely questions with answer outlines.',
  },
  {
    topic: 'career-tools',
    q: 'How often can I use Rive AI?',
    a: `On a free account each tool works ${AI_FREE_PER_DAY} time a day, and Rive AI can read your CV ${RIVE_LIMITS.read.free} times a day. With a Day Pass or Pro, every limit is ${AI_PAID_PER_DAY} a day. Job Match, Cover Letters and Mock Interview also have a quick version without AI on their pages.`,
  },
  {
    topic: 'career-tools',
    q: 'What happens to the CV I upload to Rive AI?',
    a: 'You can give it a PDF, a Word file, photos or pasted text. It is sent to an AI model to be read. We do not store the file, and what Rive AI reads stays in your browser.',
  },
  {
    topic: 'career-tools',
    q: 'Will the CV Builder add things I have not done?',
    a: 'No. It never adds employers, dates, numbers or tools that are not in your CV. You can rebuild for one job or in general, and download it as PDF or Word. Read it through before you send it.',
  },
  {
    topic: 'career-tools',
    q: 'Are the courses free?',
    a: 'The Courses page lists courses that are free to study. They are run by other providers, not by us, so check each provider for its terms, including any charge for a certificate.',
  },
  {
    topic: 'career-tools',
    q: 'What is the AI CV Review?',
    a: `Paste your CV text on your Profile page, choose a target role, and receive a 0–100 score, strengths, gaps, missing ATS keywords and rewrite tips. It’s available on every signed-in account: ${AI_FREE_PER_DAY} review a day on the free plan, ${AI_PAID_PER_DAY} a day with a Day Pass or Pro. The review is generated by an AI model from a provider our team configures.`,
  },
  {
    topic: 'career-tools',
    q: 'What is the AI Interview Prep?',
    a: `Type a role and level (e.g. "Senior Backend Engineer") on the Interview Prep page and get behavioural, technical and remote-specific questions with answer outlines, common mistakes, red flags to avoid and questions to ask the interviewer. It’s available on every signed-in account: ${AI_FREE_PER_DAY} prep a day on the free plan, ${AI_PAID_PER_DAY} a day with a Day Pass or Pro.`,
  },
  {
    topic: 'pricing',
    q: 'Can I cancel my subscription?',
    a: 'There is nothing to cancel on a plan bought today: every plan is one payment that never renews, and access ends on its own when the period you paid for is over. If you have an older Pro subscription that renews, cancel it from Profile → Billing. Future charges stop, you keep Pro until the end of your current period, and there are no cancellation fees.',
  },
  {
    topic: 'pricing',
    q: 'Is my payment information secure?',
    a: 'Yes. All payments go through Paystack, which is PCI-DSS Level 1 certified. RiveTalent AI never stores card numbers — only a customer reference. Webhooks are signed with HMAC-SHA512 and verified server-side before any subscription changes.',
  },
  {
    topic: 'pricing',
    q: `Does Day Pass roll over if I don’t use my ${DAY_PASS_APPLICATIONS} applications?`,
    a: `No. Day Pass is a 24-hour window with a ${DAY_PASS_APPLICATIONS}-application limit. Unused applications expire when the window does. If you need more, Pro Monthly gives unlimited applications for ${PLAN_PRICE.pro} / month.`,
  },
  {
    topic: 'remote-work',
    q: 'How is RiveTalent AI different from Indeed or LinkedIn?',
    a: 'Indeed and LinkedIn aren’t remote-first, and many "remote" listings there are hybrid or limited to one country. RiveTalent AI is built around remote roles, with region, country and timezone filters to help you find roles open to African candidates. Every account also includes Rive AI tools with a free daily limit, plus Naira pricing through Paystack.',
  },
  {
    topic: 'about-us',
    q: 'Where are you based and who runs this?',
    a: 'RiveTalent AI is built and operated by a small team based in Nigeria. We started because the existing remote job boards weren’t designed for African talent — pricing was in USD, filtering by African region was non-existent, and there was no localised support. See /about for more.',
  },
  {
    topic: 'about-us',
    q: 'Do you have a mobile app?',
    a: 'Yes. There’s an Android app, and the website is a Progressive Web App (PWA): on any phone, choose "Add to Home Screen" in your browser to use it like an app.',
  },
];

const TOPICS: { id: Topic; label: string }[] = [
  { id: 'pricing', label: 'Plans and payments' },
  { id: 'remote-work', label: 'Finding remote work' },
  { id: 'career-tools', label: 'Rive AI and courses' },
  { id: 'about-us', label: 'About us' },
];

export default function FaqPage() {
  // FAQPage JSON-LD for rich Google result
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <MarketingHero
        title="Common questions, honest answers"
        lead="Plans and payments, how jobs are sourced, Rive AI and working remotely from Africa."
        image={glassRoof}
      />

      <Container className="pb-14 pt-6 sm:pb-24 sm:pt-12">
        <div className="lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-16">
          {/* Topic index, sticky beside the answers on desktop */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <ChipRow label="FAQ topics" className="lg:hidden" items={TOPICS.map(t => ({ href: `#${t.id}`, label: t.label }))} />
            <nav aria-label="FAQ topics" className="hidden lg:block">
              <ul className="border-l border-line">
                {TOPICS.map(({ id, label }) => (
                  <li key={id}>
                    <a href={`#${id}`} className="-ml-px flex min-h-[44px] items-center border-l-2 border-transparent pl-4 text-base font-semibold text-ink-3 transition-colors hover:border-primary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <div className="mt-8 min-w-0 space-y-11 sm:space-y-14 lg:mt-0">
            {TOPICS.map(({ id, label }) => (
              <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28">
                <h2 id={`${id}-title`} className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">{label}</h2>
                <div className="mt-2 divide-y divide-line sm:mt-4">
                  {FAQS.filter(f => f.topic === id).map(f => (
                    <details key={f.q} className="group">
                      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-5 rounded-sm py-4 text-left text-md font-semibold leading-snug tracking-[-0.01em] text-ink marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:py-5 [&::-webkit-details-marker]:hidden">
                        {f.q}
                        <Plus aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-4 transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none" />
                      </summary>
                      <p className="max-w-[66ch] pb-6 pr-4 text-base leading-relaxed text-ink-3 sm:pr-12">{f.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            ))}

            <div className="flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-bold tracking-[-0.015em] text-ink">Question not answered?</p>
                <p className="mt-1 text-base text-ink-3">Send us a message and we&rsquo;ll get back to you.</p>
              </div>
              <Link href="/contact" className={buttonVariants({ size: 'lg', className: 'self-start sm:self-auto' })}>Contact us</Link>
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}
