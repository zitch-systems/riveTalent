// app/contact/page.tsx — Server-rendered shell + ContactForm client island.
// Was 'use client' over the whole tree even though the static parts
// (heading, description, email-us-directly link) don't need it.
import type { Metadata } from 'next';
import Link from 'next/link';
import meetingRoom from '@/public/images/scenes/meeting-room.jpg';
import { ContactForm } from '@/components/contact/ContactForm';
import { Container } from '@/components/ui/primitives';
import { MarketingHero } from '@/components/marketing/MarketingHero';

const URL = 'https://www.rivetalent.com/contact';

export const metadata: Metadata = {
  title: { absolute: 'Contact RiveTalent AI' },
  description: 'Have a question, feedback, or need help? Reach the RiveTalent AI team. We respond within 24–48 hours.',
  alternates: { canonical: URL },
  openGraph: {
    title: 'Contact RiveTalent AI',
    description: 'Have a question, feedback, or need help? Reach the RiveTalent AI team.',
    url: URL,
    type: 'website',
  },
};

export default function ContactPage() {
  return (
    <>
      <MarketingHero
        title="Contact us"
        lead="Have a question, feedback, or need help? We typically respond within 24–48 hours."
        image={meetingRoom}
        imageClassName="object-[42%_70%] lg:object-[50%_58%]"
      />

      <Container className="pb-16 pt-6 sm:pb-24 sm:pt-12">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
          <div className="min-w-0">
            <ContactForm />
          </div>

          <aside className="divide-y divide-line lg:pt-2" aria-label="Other ways to reach us">
            <div className="pb-6">
              <h2 className="text-md font-bold tracking-[-0.015em] text-ink">Email us directly</h2>
              <a href="mailto:hello@rivetalent.com" className="mt-1 inline-flex min-h-11 items-center break-all text-base font-semibold text-primary-ink underline-offset-4 hover:underline">
                hello@rivetalent.com
              </a>
            </div>
            <div className="pt-6">
              <h2 className="text-md font-bold tracking-[-0.015em] text-ink">Looking for a quick answer?</h2>
              <p className="mt-1.5 text-base leading-relaxed text-ink-3">Pricing, payments and the career tools are covered in the FAQ.</p>
              <Link href="/faq" className="mt-1 inline-flex min-h-11 items-center text-base font-semibold text-primary-ink underline-offset-4 hover:underline">Read the FAQ</Link>
            </div>
          </aside>
        </div>
      </Container>
    </>
  );
}
