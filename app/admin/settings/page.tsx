// app/admin/settings/page.tsx — where each setting lives.
//
// This was a form that saved into the site_settings table. Nothing on the site
// or in the app reads that table, so "Maintenance mode" and the rest changed
// nothing.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Code2, LayoutDashboard, Server, Triangle } from 'lucide-react';
import { Container, PageHeader } from '@/components/ui/primitives';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS, PLAN_PRICE } from '@/lib/plan-display';
import { SectionCard } from '../_components/admin-ui';

const Env = ({ children }: { children: string }) => (
  <code className="break-all rounded bg-surface-3 px-1 font-mono text-[12px]">{children}</code>
);
const To = ({ href, children }: { href: string; children: ReactNode }) => (
  <Link href={href} className="font-semibold text-primary-ink underline underline-offset-2">{children}</Link>
);

const GROUPS: { title: string; icon: ReactNode; description?: string; rows: [string, ReactNode][] }[] = [
  {
    title: 'In this admin area',
    icon: <LayoutDashboard />,
    rows: [
      ['AI provider, model and key', <To key="a" href="/admin/ai-discovery">AI Discovery</To>],
      ['Where jobs come from', <span key="b"><To href="/admin/sources">Sources</To>, <To href="/admin/company-import">Bulk import</To> and <To href="/admin/jobspy">JobSpy</To></span>],
      ['Someone’s role, paid time or suspension', <To key="c" href="/admin/users">Users</To>],
      ['An email to members', <To key="d" href="/admin/broadcasts">Broadcasts</To>],
      ['Your own two-factor sign-in', <To key="e" href="/admin/verify">Two-factor authentication</To>],
    ],
  },
  {
    title: 'In Vercel',
    icon: <Triangle />,
    description: 'Project → Settings → Environment Variables. A changed value starts working with the next deployment.',
    rows: [
      ['Site address', <Env key="a">NEXT_PUBLIC_APP_URL</Env>],
      ['Paystack key', <Env key="b">PAYSTACK_SECRET_KEY</Env>],
      ['Email sending', <span key="c"><Env>RESEND_API_KEY</Env> and <Env>RESEND_FROM_EMAIL</Env></span>],
    ],
  },
  {
    title: 'In Supabase',
    icon: <Server />,
    rows: [
      ['Stop new sign-ups', 'Authentication → Sign In / Providers → Allow new users to sign up'],
      ['Confirmation and password emails', 'Authentication → Emails'],
    ],
  },
  {
    title: 'Set in the code',
    icon: <Code2 />,
    description: 'Ask a developer to change these.',
    rows: [
      ['Prices', `Day Pass ${PLAN_PRICE.dayPass}, Pro ${PLAN_PRICE.pro} a month or ${PLAN_PRICE.proAnnual} a year`],
      ['Free trial', `${FREE_TRIAL_APPLICATIONS} applications in the first ${FREE_TRIAL_DAYS} days`],
      ['When jobs close', 'When their source stops listing them, or after 60 days without being seen'],
    ],
  },
];

export default function AdminSettingsPage() {
  return (
    <Container size="wide" className="py-6 sm:py-8">
      <div className="max-w-3xl">
        <PageHeader title="Settings" description="Where to change each part of the site." />
        <div className="space-y-6">
          {GROUPS.map(({ title, icon, description, rows }) => (
            <SectionCard key={title} title={title} icon={icon} description={description}>
              <dl className="divide-y divide-line">
                {rows.map(([what, where]) => (
                  <div key={what} className="grid gap-x-6 gap-y-0.5 py-3 text-sm first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                    <dt className="font-medium text-ink">{what}</dt>
                    <dd className="text-ink-3">{where}</dd>
                  </div>
                ))}
              </dl>
            </SectionCard>
          ))}
        </div>
      </div>
    </Container>
  );
}
