import type { Metadata } from 'next';
import Link from 'next/link';
import { Earth, CreditCard, Clock, Lock } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About RemoteJobs44',
  description: 'Learn how RemoteJobs44 helps people search for remote work, compare job requirements and manage applications.',
  alternates: { canonical: '/about' },
};

const VALUES = [
  { icon: Earth, title: 'Location matters', desc: 'A remote job may be limited to one country. We show the location provided by the source so you can check before applying.' },
  { icon: CreditCard, title: 'Free browsing', desc: 'Search without an account. Register to save jobs and use up to three applications in your first seven days.' },
  { icon: Clock, title: 'Work that fits', desc: 'Filter by experience, contract type and timezone to focus on jobs that suit your schedule.' },
  { icon: Lock, title: 'Your application', desc: 'Check the employer’s instructions and complete the application on the specified channel. Track your progress in your dashboard.' },
];

export default function AboutPage() {
  return (
    <div className="max-w-[900px] mx-auto px-5 py-16">

      {/* Hero */}
      <div className="text-center mb-16">
        <h1 className="font-display font-extrabold text-4xl text-stone-900 dark:text-stone-100 tracking-tight mb-4">
          Remote work starts with the right fit
        </h1>
        <p className="text-stone-600 dark:text-stone-300 text-lg max-w-xl mx-auto leading-relaxed">
          Search for remote jobs worldwide, check where you can work and keep track of your applications.
        </p>
      </div>

      <div className="mb-12">
        <h2 className="font-display font-extrabold text-2xl mb-4">Why we built RemoteJobs44</h2>
        <p className="leading-relaxed text-stone-600 dark:text-stone-300">
          A role can sound ideal until you discover that the employer only hires in another country.
          We bring opportunities from employer career pages and job feeds together so you can
          compare location requirements, working hours and published pay before you apply.
        </p>
      </div>

      {/* Editorial section — author bylines on /blog/* and /resources/*
          link here, so the byline lands on real context about who's
          writing rather than a generic Organization page. */}
      <section id="editorial" className="mb-16 scroll-mt-24">
        <h2 className="font-display font-extrabold text-2xl text-stone-900 dark:text-stone-100 tracking-tight mb-5">RemoteJobs44 Editorial</h2>
        <div className="card p-6 space-y-3">
          <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
            The Editorial team writes the blog posts and resource articles you find on RemoteJobs44. We&rsquo;re Nigerian remote-work practitioners — engineers, designers, and operators who landed our own international remote jobs and now help others do the same.
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
            Everything we publish is checked against current job-board data and our own application experience. We don&rsquo;t publish AI-generated content. When a piece is reviewed by a domain specialist (a senior engineer on the engineering-jobs guide, a recruiter on the CV review tips), we say so on the byline.
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
            Spot something wrong or out-of-date? <a href="mailto:hello@remotejobs44.com" className="text-brand-700 dark:text-brand-400 font-semibold hover:underline">Tell us</a> — we&rsquo;ll update the article and note the correction.
          </p>
        </div>
      </section>

      {/* Values */}
      <div className="mb-16">
        <h2 className="font-display font-extrabold text-2xl text-stone-900 dark:text-stone-100 tracking-tight mb-7">What we stand for</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {VALUES.map(v => (
            <div key={v.title} className="card p-6">
              <v.icon aria-hidden className="w-7 h-7 text-brand-600 dark:text-brand-400 mb-3" />
              <h3 className="font-display font-bold text-lg text-stone-900 dark:text-stone-100 mb-2">{v.title}</h3>
              <p className="text-sm text-stone-500 dark:text-stone-400 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="card p-8 text-center bg-brand-50 dark:bg-brand-900/10 border-brand-200 dark:border-brand-800">
        <h2 className="font-display font-extrabold text-2xl text-stone-900 dark:text-stone-100 mb-3">
          Ready to find your remote job?
        </h2>
        <p className="text-stone-600 dark:text-stone-300 mb-6">Browse for free and save roles that match your skills.</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Link href="/jobs"
            className="px-6 py-3 bg-brand-700 dark:bg-brand-500 text-white font-bold rounded-xl hover:bg-brand-600 transition-colors">
            Browse Jobs
          </Link>
          <Link href="/register"
            className="px-6 py-3 border border-stone-200 dark:border-[#1e3a5f] text-stone-600 dark:text-stone-300 font-bold rounded-xl hover:bg-stone-50 dark:hover:bg-[#162033] transition-colors">
            Create Free Account
          </Link>
        </div>
      </div>
    </div>
  );
}
