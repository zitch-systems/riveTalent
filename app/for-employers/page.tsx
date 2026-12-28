// app/for-employers/page.tsx — Employer-targeted landing page.
import type { Metadata } from 'next';
import { Users, Globe2, FileCheck2, Send, ArrowRight, CheckCircle2, MessageCircle, Briefcase } from 'lucide-react';
import interviewImg from '@/public/images/interview-call.jpg';
import { waLink } from '@/lib/whatsapp';
import { Card, IconBadge, SectionHeading } from '@/components/ui/primitives';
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
        pill="For employers"
        pillIcon={<Briefcase />}
        title="Hire remote talent from Africa"
        lead="African remote professionals across engineering, design, product, marketing and customer success. Direct ATS integration, no data fragmentation, no fee for basic listing."
        image={interviewImg}
        actions={
          <>
            <a href="mailto:hello@remotejobs44.com?subject=Employer%20inquiry" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              Email us <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </a>
          </>
        }
      />

      {/* Benefits */}
      <MarketingSection tone="surface">
        <SectionHeading eyebrow="Why list with us" title="Reach remote-ready talent without changing your pipeline" />
        <div className="mt-12 grid gap-4 md:grid-cols-2 md:gap-5">
          {BENEFITS.map(({ icon: Icon, title, body }) => (
            <Card key={title} padding="lg">
              <IconBadge tone="primary" size="lg"><Icon /></IconBadge>
              <h3 className="mt-5 text-lg font-bold tracking-[-0.015em] text-ink">{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-3">{body}</p>
            </Card>
          ))}
        </div>
      </MarketingSection>

      {/* How to get listed */}
      <MarketingSection>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <SectionHeading eyebrow="Get listed" title="How to list your roles" />
            <div className="mt-8 rounded-lg border border-success/25 bg-success-soft p-5 text-success-ink">
              <p className="flex items-start gap-2.5 text-[15px] font-semibold">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Basic listing is free. Featured placement and direct sourcing services available — email for pricing.</span>
              </p>
            </div>
          </div>

          <ol className="relative space-y-4">
            {STEPS.map((s, i) => (
              <li key={i} className="relative flex items-start gap-5 rounded-lg border border-line bg-surface p-5 shadow-card sm:p-6">
                <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-navy text-[15px] font-extrabold text-white shadow-raised dark:bg-brand-600" aria-hidden="true">
                  {i + 1}
                </span>
                <p className="pt-2 text-[15px] leading-relaxed text-ink-2">
                  <span className="sr-only">Step {i + 1}: </span>{s}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </MarketingSection>

      <MarketingCta
        title="Questions about hiring?"
        description={
          <>
            Email{' '}
            <a href="mailto:hello@remotejobs44.com" className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
              hello@remotejobs44.com
            </a>{' '}
            or message us on WhatsApp.
          </>
        }
        actions={
          <>
            <a href="mailto:hello@remotejobs44.com?subject=Employer%20inquiry" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
              Email us <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
            </a>
          </>
        }
      />
    </>
  );
}
