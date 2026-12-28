import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, ArrowRight, CircleHelp, Mail, Monitor, Smartphone, Trash2, TriangleAlert } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { Container, Eyebrow, IconBadge } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

// Public, no-login page that tells people how to delete their account and what
// that removes. Google Play requires such a link in the Data safety form for any
// app that lets people create an account, and it has to work for someone who has
// already uninstalled the app — so it must stay reachable without signing in.
//
// Keep the lists below in step with what deletion actually does:
//   * app/api/profile/delete-account/route.ts (website)
//   * supabase/functions/delete-account/index.ts (Android app)
//   * the ON DELETE rules in supabase/*.sql (paystack_transactions keeps the
//     payment row but drops its user_id).
export const metadata: Metadata = {
  title: 'Delete your account',
  description:
    'How to delete your RiveTalent AI account from the Android app or the website, what is removed — including your CV and profile photo — and what we keep.',
  alternates: { canonical: '/delete-account' },
};

const UPDATED = 'October 2026';

const SECTIONS = {
  inApp: { id: 'in-the-app', heading: 'In the Android app' },
  website: { id: 'on-the-website', heading: 'On the website' },
  cannotSignIn: { id: 'cannot-sign-in', heading: 'If you can’t sign in, or no longer have the app' },
  deleted: { id: 'what-is-deleted', heading: 'What is deleted' },
  kept: { id: 'what-we-keep', heading: 'What we keep, and why' },
  questions: { id: 'questions', heading: 'Questions' },
} as const;

const ORDER = [
  SECTIONS.inApp,
  SECTIONS.website,
  SECTIONS.cannotSignIn,
  SECTIONS.deleted,
  SECTIONS.kept,
  SECTIONS.questions,
];

const RELATED = [
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms & Conditions' },
  { href: '/cookies', label: 'Cookie Policy' },
];

const two = (n: number) => String(n).padStart(2, '0');

const textLink =
  'font-semibold text-primary-ink underline decoration-primary-ink/30 underline-offset-2 transition-colors hover:decoration-primary-ink';

type Tone = 'primary' | 'danger' | 'neutral';

function SectionCard({ section, icon, tone = 'primary', className, children }: {
  section: { id: string; heading: string };
  icon: ReactNode;
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  const n = ORDER.findIndex(s => s.id === section.id) + 1;
  return (
    <section
      id={section.id}
      className={cn('flex scroll-mt-28 flex-col rounded-lg border border-line bg-surface p-6 shadow-card sm:p-7', className)}
    >
      <div className="flex items-center justify-between gap-3">
        <IconBadge tone={tone}>{icon}</IconBadge>
        <span aria-hidden="true" className="text-[12px] font-semibold text-ink-4 tabular">{two(n)}</span>
      </div>
      <h2 className="mt-4 text-lg font-bold leading-snug tracking-[-0.015em] text-ink sm:text-xl">{section.heading}</h2>
      <div className="mt-3 flex flex-1 flex-col text-[15px] leading-relaxed text-ink-2">{children}</div>
    </section>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return <ol role="list" className="space-y-3">{children}</ol>;
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="mt-px grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary-soft text-[12px] font-bold text-primary-soft-ink tabular"
      >
        {n}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function Outcome({ children }: { children: ReactNode }) {
  return <p className="mt-5 border-t border-line pt-4 text-sm text-ink-3">{children}</p>;
}

const DELETED_ITEMS: ReactNode[] = [
  'your sign-in details (email address and password);',
  'your profile — name, headline, bio, links, work experience, skills and job preferences;',
  'the CV you uploaded and the text we extracted from it, and your profile photos;',
  'your saved jobs, tracked applications and the notes you added to them;',
  'your job alerts and in-app notifications;',
  'the push-notification registrations for your devices;',
  'the referral records you created; and',
  'your plan and subscription record.',
];

export default function DeleteAccountPage() {
  return (
    <div className="pb-16 sm:pb-20">
      {/* Header band */}
      <header className="relative isolate border-b border-line bg-surface">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-grid mask-radial" />
        <Container className="pb-10 pt-8 sm:pb-12 sm:pt-12">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-ink underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to home
          </Link>
          <div className="mt-4 max-w-3xl">
            <Eyebrow>Account and privacy</Eyebrow>
            <h1 className="mt-3 text-display-3 font-extrabold text-ink">Delete your account</h1>
            <p className="mt-3 text-fluid-lead text-ink-3">
              How to delete your RiveTalent AI account — from the Android app or the website — and what happens to your data.
            </p>
            <p className="mt-4 text-[13px] text-ink-4">Last updated: {UPDATED}</p>
          </div>

          <nav aria-label="Table of contents" className="mt-8">
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-ink-4">On this page</h2>
            <ol role="list" className="mt-3 flex flex-wrap gap-2">
              {ORDER.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-ink-2 shadow-xs transition-colors hover:border-line-strong hover:text-ink sm:min-h-9"
                  >
                    <span aria-hidden="true" className="text-[12px] font-semibold text-ink-4 tabular">{two(i + 1)}</span>
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </Container>
      </header>

      <Container className="pt-10 sm:pt-12">
        {/* How to delete */}
        <div className="grid gap-5 lg:grid-cols-3">
          <SectionCard section={SECTIONS.inApp} icon={<Smartphone />}>
            <Steps>
              <Step n={1}>Open the RiveTalent AI app and sign in.</Step>
              <Step n={2}>
                Go to the <strong className="font-semibold text-ink">Profile</strong> tab and tap <strong className="font-semibold text-ink">Settings</strong>.
              </Step>
              <Step n={3}>
                Under <strong className="font-semibold text-ink">Danger zone</strong>, tap <strong className="font-semibold text-ink">Delete account</strong>.
              </Step>
              <Step n={4}>
                When asked &ldquo;Delete account?&rdquo;, tap <strong className="font-semibold text-ink">Delete</strong>.
              </Step>
            </Steps>
            <Outcome>Your account is deleted straight away and you are signed out.</Outcome>
          </SectionCard>

          <SectionCard section={SECTIONS.website} icon={<Monitor />}>
            <Steps>
              <Step n={1}>
                Sign in at <a href="https://www.rivetalent.com/login" className={textLink}>rivetalent.com</a>.
              </Step>
              <Step n={2}>
                Open your <strong className="font-semibold text-ink">Profile</strong> and choose <strong className="font-semibold text-ink">Delete account</strong>, or go
                straight to <a href="/profile/billing#danger" className={textLink}>Billing &amp; subscription &rarr; Delete account</a>{' '}
                (you will be asked to sign in first).
              </Step>
              <Step n={3}>
                Type <strong className="font-semibold text-ink">DELETE</strong> to confirm, then choose <strong className="font-semibold text-ink">Permanently delete</strong>.
              </Step>
            </Steps>
            <Outcome>Your account is deleted straight away and you are signed out.</Outcome>
            {/* This only navigates (sign-in first, then the type-DELETE
                confirmation on /profile/billing#danger), so it is an outlined
                link, not the filled danger button of the real delete action. */}
            <div className="mt-auto pt-5">
              <a
                href="/profile/billing#danger"
                className={cn(buttonVariants({ variant: 'secondary', block: true }), 'text-danger-ink hover:border-danger/40 hover:bg-danger-soft')}
              >
                Go to Delete account
                <ArrowRight className="h-4 w-4" />
              </a>
              <p className="mt-2 text-center text-[13px] text-ink-4">You confirm before anything is deleted.</p>
            </div>
          </SectionCard>

          <SectionCard section={SECTIONS.cannotSignIn} icon={<Mail />} tone="neutral">
            <p>
              Email <a href="mailto:hello@remotejobs44.com?subject=Delete%20my%20account" className={textLink}>hello@remotejobs44.com</a>{' '}
              from the address you registered with, with the subject &ldquo;Delete my account&rdquo;. We may
              ask you to confirm that the account is yours before we delete it, and we will complete the
              request within the time the law allows.
            </p>
          </SectionCard>
        </div>

        {/* What happens to your data */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <SectionCard section={SECTIONS.deleted} icon={<Trash2 />} tone="danger">
            <p>Deleting your account permanently removes:</p>
            <ul role="list" className="mt-3 space-y-2">
              {DELETED_ITEMS.map((item, i) => (
                <li key={i} className="flex gap-3">
                  <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-danger" />
                  <span className="min-w-0">{item}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 flex items-center gap-2 rounded-md bg-danger-soft px-3.5 py-2.5 text-sm font-semibold text-danger-ink">
              <TriangleAlert className="h-4 w-4 shrink-0" />
              This cannot be undone.
            </p>
          </SectionCard>

          <SectionCard section={SECTIONS.kept} icon={<Archive />} tone="neutral">
            <ul role="list" className="space-y-4">
              <li>
                <strong className="block font-semibold text-ink">Payment records.</strong>{' '}
                We keep a record of each payment — its reference, the plan,
                the amount, the currency and the date — for accounting and to resolve disputes. After you
                delete your account that record is no longer linked to you. Our payment processor, Paystack,
                keeps its own records under its own policy.
              </li>
              <li className="border-t border-line pt-4">
                <strong className="block font-semibold text-ink">Backups.</strong>{' '}
                Copies of our database that our infrastructure provider holds for
                disaster recovery are not edited; they expire on the provider&rsquo;s normal schedule.
              </li>
              <li className="border-t border-line pt-4">
                <strong className="block font-semibold text-ink">Referrals made by others.</strong>{' '}
                If someone referred you, their own referral record
                stays, but it no longer points to you.
              </li>
            </ul>
          </SectionCard>
        </div>

        <SectionCard section={SECTIONS.questions} icon={<CircleHelp />} tone="neutral" className="mt-5">
          <p>
            See our <a href="/privacy" className={textLink}>Privacy Policy</a> for how we handle your data, or email{' '}
            <a href="mailto:hello@remotejobs44.com" className={textLink}>hello@remotejobs44.com</a>.
          </p>
        </SectionCard>

        {/* Related documents + contact */}
        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line pt-6 text-sm">
          <span className="text-ink-4">Related:</span>
          {RELATED.map(r => (
            <Link key={r.href} href={r.href} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline-offset-4 hover:underline">
              {r.label}
            </Link>
          ))}
          <a href="mailto:hello@remotejobs44.com" className="inline-flex min-h-11 items-center font-medium text-primary-ink underline-offset-4 hover:underline">
            Contact us
          </a>
        </div>
      </Container>
    </div>
  );
}
