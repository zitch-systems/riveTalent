'use client';
// app/(member)/alerts/page.tsx — Alerts
//
// Two parts:
//   * Job alert emails (JobAlertManager): real data from /api/alerts, the
//     feed the daily cron emails from.
//   * Notifications: there is no backend notification feed yet, so the
//     panel says in-app notifications aren't available and points to where real
//     status lives (Applications). The old sample entries were invented
//     events and have been removed. Wire a real `/api/notifications` feed in
//     here when it exists.
import Link from 'next/link';
import { ArrowRight, Inbox, ClipboardList, Briefcase } from 'lucide-react';
import { useMemberGate } from '@/lib/member/use-member-gate';
import { cn } from '@/lib/utils';
import { MemberLoading } from '@/components/member/MemberLoading';
import { JobAlertManager } from '@/components/member/JobAlertManager';
import { MemberPage, MemberPanel } from '@/components/member/ui';
import { EmptyState, PageHeader } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { AlertsArt } from '@/components/brand/Illustrations';

export default function AlertsPage() {
  const { ready } = useMemberGate();

  if (!ready) return <MemberLoading />;

  return (
    <MemberPage>
      <PageHeader
        title="Alerts"
        description="Choose the roles we email you about."
        actions={
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary' })}>
            <Briefcase className="h-4 w-4" aria-hidden="true" /> Browse jobs
          </Link>
        }
      />

      {/* One column up to xl; from xl the notifications sit in a side column.
          The email-alert settings stay first in reading order. */}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-8">
        <div className="min-w-0">
          <JobAlertManager />
        </div>

        <MemberPanel
          title="Notifications"
          description="In-app notifications aren’t available yet."
          icon={<Inbox />}
          iconTone="neutral"
          headingId="alerts-notifications-title"
          bodyClassName="p-0 sm:p-0"
        >
          <EmptyState
            compact
            art={<AlertsArt className="h-24 w-auto" />}
            title="No notifications here yet"
            description="There are no notifications for you yet. Your job alert emails go to your inbox, and every application you send is tracked on your Applications page."
            actions={
              <Link href="/applications" className={cn(buttonVariants({ variant: 'soft', size: 'sm' }), 'max-sm:h-11')}>
                <ClipboardList className="h-4 w-4" aria-hidden="true" /> View applications
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        </MemberPanel>
      </div>
    </MemberPage>
  );
}
