// app/contact/page.tsx — Server-rendered shell + ContactForm client island.
// Was 'use client' over the whole tree even though the static parts
// (heading, description, email-us-directly link) don't need it.
import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, Clock, HelpCircle, ArrowRight } from 'lucide-react';
import { ContactForm } from '@/components/contact/ContactForm';
import { Card, Container, IconBadge } from '@/components/ui/primitives';
import { MarketingHero } from '@/components/marketing/MarketingHero';

const URL = 'https://www.rivetalent.com/contact';

export const metadata: Metadata = {
  title: 'Contact RiveTalent AI',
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
        pill="Contact"
        pillIcon={<Mail />}
        title="Contact us"
        lead="Have a question, feedback, or need help? We’d love to hear from you. We typically respond within 24–48 hours."
      />

      <section className="pb-20 sm:pb-28">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
            <div className="min-w-0">
              <ContactForm />
            </div>

            <aside className="space-y-4" aria-label="Other ways to reach us">
              <Card padding="md" className="flex items-start gap-4">
                <IconBadge tone="primary"><Mail /></IconBadge>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-3">Or email us directly:</p>
                  <a
                    href="mailto:hello@remotejobs44.com"
                    className="mt-1 inline-block break-all text-[15px] font-bold text-primary-ink underline-offset-4 hover:underline"
                  >
                    hello@remotejobs44.com
                  </a>
                </div>
              </Card>

              <Card padding="md" className="flex items-start gap-4">
                <IconBadge tone="neutral"><Clock /></IconBadge>
                <div>
                  <p className="text-sm font-semibold text-ink-3">Response time</p>
                  <p className="mt-1 text-[15px] font-bold text-ink">Within 24–48 hours</p>
                </div>
              </Card>

              <Card variant="inset" padding="md" className="flex items-start gap-4">
                <IconBadge tone="neutral" className="bg-surface"><HelpCircle /></IconBadge>
                <div>
                  <p className="text-[15px] font-bold text-ink">Looking for a quick answer?</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-3">Pricing, payments and the career tools are covered in the FAQ.</p>
                  <Link href="/faq" className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-primary-ink hover:underline sm:min-h-0">
                    Read the FAQ <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            </aside>
          </div>
        </Container>
      </section>
    </>
  );
}
