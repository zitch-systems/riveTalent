// app/for-employers/page.tsx — Employer-targeted landing page.
import type { Metadata } from 'next';
import { Users, Globe2, FileCheck2, Send, MessageCircle } from 'lucide-react';
import windowLounge from '@/public/images/scenes/window-lounge.jpg';
import { waLink } from '@/lib/whatsapp';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';
import { MarketingCta } from '@/components/marketing/MarketingCta';

const BASE = 'https://www.rivetalent.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'For Employers — Hire Remote Talent from Africa | RiveTalent AI',
  description: 'Post remote roles and reach 5,000+ vetted African professionals — engineers, designers, marketers, and customer success. Direct apply to your ATS. List on RiveTalent AI.',
  alternates: { canonical: `${BASE}/for-employers` },
};

// Kept to what the product does today: no candidate counts or vetting claims
// we can't verify. Job seekers *can* review their CV and check their fit
// before applying; the tools are optional, so we don't promise pre-screening.
const BENEFITS = [
  { icon: Users,      title: 'Built for job seekers across Africa', body: 'List engineering, design, product, marketing, sales and customer success roles on a job board made for remote job seekers across Africa.' },
  { icon: Globe2,     title: 'WAT/EAT/SAST timezones — overlap with EU and US East Coast', body: 'African time zones run from UTC+0 to UTC+3, so most of the working day overlaps with London, and West Africa shares 2–4 hours with the US East Coast. That suits teams spread across both regions.' },
  { icon: FileCheck2, title: 'Tools to tailor before applying', body: 'Candidates can run their CV through our AI CV review and check their fit with Job Match before they apply, so it’s easier for them to tailor their application to your job description.' },
  { icon: Send,       title: 'Direct apply to your ATS', body: 'When you give us your Greenhouse / Lever / Ashby / Workable URL, applicants reach your real ATS — not a copy. No data fragmentation.' },
];

const STEPS = [
  'Email hello@remotejobs44.com with your role and target candidates.',
  'We import your Greenhouse / Lever / Ashby / Workable feed (free, automatic).',
  'Your roles appear on RiveTalent AI and in our category / country / skill landing pages.',
  'Applicants apply directly through your ATS — you keep your existing pipeline tools.',
];

const WHATSAPP_HREF = waLink('Hi RiveTalent AI — I’d like to post a role / partner with you.');

export default function ForEmployers() {
  return (
    <>
      <MarketingHero
        title="Hire remote talent from Africa"
        lead="African remote professionals across engineering, design, product, marketing and customer success. Applicants land in your own ATS, and a basic listing is free."
        image={windowLounge}
        imageClassName="object-[62%_20%] lg:object-[50%_38%]"
        actions={
          <>
            <a href="mailto:hello@remotejobs44.com?subject=Employer%20inquiry" className={buttonVariants({ size: 'lg' })}>Email us</a>
            <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </a>
          </>
        }
      />

      {/* Benefits */}
      <MarketingSection aria-labelledby="benefits-title" className="pb-10 pt-12 sm:pb-16 sm:pt-20">
        <h2 id="benefits-title" className="max-w-[24ch] text-balance text-display-2 font-extrabold text-ink">Reach remote-ready talent without changing your pipeline</h2>
        <ul className="mt-4 divide-y divide-line sm:mt-10 md:grid md:grid-cols-2 md:gap-x-14 md:gap-y-11 md:divide-y-0">
          {BENEFITS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4 py-5 md:py-0">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-primary dark:text-primary-ink" strokeWidth={1.9} aria-hidden="true" />
              <div>
                <h3 className="text-pretty text-md font-bold leading-snug tracking-[-0.015em] text-ink sm:text-lg">{title}</h3>
                <p className="mt-1.5 max-w-[56ch] text-base leading-relaxed text-ink-3">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </MarketingSection>

      {/* How to get listed */}
      <MarketingSection aria-labelledby="listing-title" className="pt-10 sm:pt-16">
        <div className="lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
          <div>
            <h2 id="listing-title" className="text-display-2 font-extrabold text-ink">How to list your roles</h2>
            <p className="mt-4 max-w-[46ch] text-md leading-relaxed text-ink-3">
              Basic listing is free. Featured placement and direct sourcing are paid services; email us for pricing.
            </p>
          </div>
          <ol className="mt-4 divide-y divide-line sm:mt-8 lg:-mt-6">
            {STEPS.map((s, i) => (
              <li key={i} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 py-5 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-x-6 sm:py-6">
                <span aria-hidden="true" className="tabular text-[34px] font-extrabold leading-[0.95] tracking-[-0.04em] text-primary sm:text-[50px] sm:leading-[0.85] dark:text-primary-ink">{i + 1}</span>
                <p className="max-w-[56ch] text-md leading-relaxed text-ink-2">
                  <span className="sr-only">Step {i + 1}: </span>{s}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </MarketingSection>

      <MarketingCta
        scene="lagos"
        title="Questions about hiring?"
        description={
          <>
            Email{' '}
            <a href="mailto:hello@remotejobs44.com" className="font-semibold underline decoration-current/40 underline-offset-4 hover:decoration-current">
              hello@remotejobs44.com
            </a>{' '}
            or message us on WhatsApp.
          </>
        }
        actions={
          <>
            <a href="mailto:hello@remotejobs44.com?subject=Employer%20inquiry" className={buttonVariants({ size: 'lg' })}>Email us</a>
            <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </a>
          </>
        }
      />
    </>
  );
}
