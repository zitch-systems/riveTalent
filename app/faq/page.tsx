// app/faq/page.tsx — FAQ with JSON-LD FAQPage schema (rich Google result).
import type { Metadata } from 'next';
import Link from 'next/link';
import { HelpCircle, ArrowRight } from 'lucide-react';

const BASE = 'https://remotejobs44.com';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description: 'Frequently asked questions about RemoteJobs44 — pricing, payments, AI tools, application tracking, and remote work from Africa.',
  alternates: { canonical: `${BASE}/faq` },
};

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Is RemoteJobs44 free to use?',
    a: 'Browsing and saving jobs is free. New accounts get three applications in their first seven days. A ₦500 Day Pass allows up to 10 applications in 24 hours. Pro includes unlimited applications, employer profiles and job alerts for ₦2,999 per month or ₦29,999 per year.',
  },
  {
    q: 'How do I get paid by remote employers?',
    a: 'Payment methods depend on your employer and contract. Ask which currencies, payment providers and schedules are available where you live.',
  },
  {
    q: 'Will US / UK / EU companies actually hire from Africa?',
    a: 'Some employers hire internationally. Check each listing for permitted countries, working hours and visa requirements before you apply.',
  },
  {
    q: 'How are jobs sourced?',
    a: 'We collect openings from employer career pages and external feeds. Check the original posting for requirements and closing dates.',
  },
  {
    q: 'What is the AI CV Review?',
    a: 'A Pro feature: paste your CV text, choose a target role, and receive a 0–100 score, a list of strengths, gaps, missing ATS keywords, and rewrite tips. The review uses one of 8 supported AI providers (Claude, OpenAI, Gemini, Groq, Mistral, etc.) that an admin enables in the platform.',
  },
  {
    q: 'What is the AI Interview Prep?',
    a: 'Type a role + level (e.g. "Senior Backend Engineer"), get back behavioural, technical, and remote-specific interview questions with answer skeletons and red-flag mistakes to avoid. Pro feature.',
  },
  {
    q: 'Will I be charged automatically?',
    a: 'Plans purchased through our current checkout are one-time payments. You can renew when your access ends. Check your billing page for your current access period.',
  },
  {
    q: 'Is my payment information secure?',
    a: 'Yes. All payments go through Paystack, which is PCI-DSS Level 1 certified. RemoteJobs44 never stores card numbers — only a customer reference. Webhooks are signed with HMAC-SHA512 and verified server-side before any subscription changes.',
  },
  {
    q: 'Does Day Pass roll over if I don’t use my 10 applications?',
    a: 'No. Day Pass is a 24-hour window with a 10-application limit. Unused applications expire when the window does. If you need more, Pro Monthly gives unlimited applications for ₦2,999 / month.',
  },
  {
    q: 'How is RemoteJobs44 different from Indeed or LinkedIn?',
    a: 'Search defaults to remote jobs. You can also find hybrid and on-site roles or look for relocation assistance. Use the country and timezone filters to narrow your results.',
  },
  {
    q: 'Where are you based and who runs this?',
    a: 'RemoteJobs44 is built and operated by a small team based in Nigeria. We started because the existing remote job boards weren’t designed for African talent — pricing was in USD, filtering by African region was non-existent, and there was no localised support. See /about for more.',
  },
  {
    q: 'Do you have a mobile app?',
    a: 'Yes — RemoteJobs44 is a Progressive Web App (PWA), so you can "Add to Home Screen" from your mobile browser and use it like a native app. No app store install required.',
  },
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
    <div className="max-w-[800px] mx-auto px-5 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-400 text-xs font-bold uppercase tracking-wider mb-3">
          <HelpCircle className="w-3.5 h-3.5" /> Frequently Asked Questions
        </div>
        <h1 className="font-display font-extrabold text-3xl text-stone-900 dark:text-stone-100 tracking-tight">
          Common questions, honest answers
        </h1>
      </div>

      <div className="space-y-3">
        {FAQS.map((f, i) => (
          <details key={i} className="card p-5 group">
            <summary className="font-bold text-base text-stone-900 dark:text-stone-100 cursor-pointer list-none flex items-center justify-between gap-3">
              {f.q}
              <span className="text-brand-600 group-open:rotate-180 transition-transform">▾</span>
            </summary>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed mt-3">{f.a}</p>
          </details>
        ))}
      </div>

      <div className="card p-6 mt-8 bg-brand-50/40 dark:bg-brand-900/10 border-brand-200 dark:border-brand-800 text-center">
        <p className="text-sm text-stone-700 dark:text-stone-300 mb-3">Question not answered?</p>
        <Link href="/contact"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-700 dark:bg-brand-500 text-white text-sm font-bold rounded-lg hover:bg-brand-600 transition-colors">
          Contact us <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
