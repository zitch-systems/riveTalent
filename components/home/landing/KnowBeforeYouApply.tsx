import Image from 'next/image';
import { MapPin, Globe2, Banknote, Link2, CheckCircle2, AlertTriangle } from 'lucide-react';
import talentImg from '@/public/images/talent-developer.jpg';
import { Container, SectionHeading } from '@/components/ui/primitives';

// Transparency section. Mirrors what the listing data actually provides:
// the location the source states, a flag when hiring countries are unclear,
// pay only when published, and where the role came from.
const POINTS = [
  { icon: MapPin, title: 'Stated location, up front', body: 'See the location from the job source, and a clear flag when hiring countries are not stated.' },
  { icon: Banknote, title: 'Pay when it’s published', body: 'Salary ranges appear whenever the source provides them, and you can filter by published pay.' },
  { icon: Link2, title: 'Know where a role came from', body: 'Each listing notes its source, from a company’s own careers page to an external feed.' },
];

export function KnowBeforeYouApply() {
  return (
    <section className="py-20 sm:py-28">
      <Container className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="relative order-2 lg:order-1">
          <div className="relative overflow-hidden rounded-xl border border-line shadow-float">
            <Image src={talentImg} alt="" placeholder="blur" sizes="(min-width: 1024px) 560px, 100vw" className="aspect-[4/3] h-auto w-full object-cover" />
          </div>
          {/* Listing facts card (illustrative) */}
          <div aria-hidden="true" className="absolute -bottom-8 right-4 w-[min(320px,85%)] rounded-[18px] border border-line bg-surface p-5 shadow-float sm:-right-6">
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-ink-4">Before you apply</div>
            <div className="mt-2 text-[15px] font-bold text-ink">Senior Backend Engineer</div>
            <ul className="mt-3 space-y-2 text-[13px]">
              <li className="flex items-start gap-2 text-ink-2"><Globe2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" />Remote · hires in Nigeria, Kenya, Ghana</li>
              <li className="flex items-start gap-2 text-ink-2"><Banknote className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" />$60k – $85k per year</li>
              <li className="flex items-start gap-2 text-ink-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />From the company’s careers page</li>
              <li className="flex items-start gap-2 text-warning-ink"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Confirm eligibility with the employer</li>
            </ul>
          </div>
        </div>

        <div className="order-1 lg:order-2">
          <SectionHeading
            eyebrow="Know before you apply"
            title="Remote doesn’t always mean anywhere. We show you the difference."
            description="Many remote roles still hire only in certain countries. RiveTalent AI puts the details that decide eligibility next to every opening, so you spend your applications where they count."
          />
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-primary-soft text-primary-ink"><Icon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" /></span>
                <div>
                  <h3 className="text-base font-bold tracking-[-0.01em] text-ink">{title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-ink-3">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
