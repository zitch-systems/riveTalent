'use client';
// components/jobs/use-apply.tsx
//
// What the Apply button does, for both the job cards and the job page: record
// the application, then open the employer's page. The server decides who may
// apply and hands the link over with the answer.
import { useCallback, useRef, useState } from 'react';
import { applicationsApi } from '@/lib/api';
import { evaluateFreeTrial } from '@/lib/auth/free-trial';
import { openApplyTab } from '@/lib/jobs/apply-tab';
import { useAuthStore, useJobsStore, useUIStore } from '@/lib/store';
import { modalService } from '@/components/ui/Modal';
import { PaywallModal } from '@/components/jobs/PaywallModal';
import type { Job } from '@/lib/types';

const REAL_JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Channel = { applyUrl?: string | null; applyEmail?: string | null };
const targetOf = (c: Channel) => c.applyUrl || (c.applyEmail ? `mailto:${c.applyEmail}` : null);

export function useApply(job: Job): { apply: () => Promise<void>; applying: boolean } {
  const [applying, setApplying] = useState(false);
  // State changes a render late; a quick double tap must not apply twice.
  const busy = useRef(false);

  const apply = useCallback(async () => {
    if (busy.current) return;
    const { user, isPro } = useAuthStore.getState();
    const { hasApplied, addApplication, applications } = useJobsStore.getState();
    const { toast } = useUIStore.getState();

    if (!user) { modalService.open(<PaywallModal mode="login" />); return; }
    const applied = hasApplied(job.id);
    // Someone whose free applications are over goes straight to the plans.
    // Every other limit, the Day Pass's included, is the server's to answer:
    // only it knows when the current pass started.
    if (!applied && !isPro()
      && !evaluateFreeTrial({ registeredAt: user.joinedAt, used: applications.length }).canApply) {
      modalService.open(<PaywallModal mode="subscribe" />);
      return;
    }

    busy.current = true;
    setApplying(true);
    const tab = openApplyTab();
    const known = targetOf(job); // paid members get the link with the job
    const open = (channel: Channel) => {
      if (!tab.go(known ?? targetOf(channel))) {
        toast('This job has no application link on file.', 'error');
        return false;
      }
      return true;
    };
    try {
      if (!REAL_JOB_ID.test(job.id)) {
        open({}); // sample data: nothing to record
      } else if (applied) {
        open(known ? {} : await applicationsApi.getChannel(job.id));
      } else {
        const app = await applicationsApi.apply(job.id);
        addApplication(app);
        if (open(app)) toast('Added to your applications', 'success');
      }
    } catch (err: any) {
      if (err?.code === 'already_applied') {
        // Applied on another device, or before this page knew about it.
        try { open(known ? {} : await applicationsApi.getChannel(job.id)); }
        catch (e: any) { tab.cancel(); toast(e?.message ?? 'Could not load the application link', 'error'); }
      } else if (err?.code === 'plan_required' || err?.code === 'day_pass_limit') {
        tab.cancel();
        modalService.open(<PaywallModal mode="subscribe" reason={err.message} proOnly={err.code === 'day_pass_limit'} />);
      } else if (known && err?.code === 'unavailable') {
        // Our own failure should not stop someone who already has the link.
        tab.go(known);
        toast('We couldn’t add this to your applications. The employer’s page is open.', 'error', 6000);
      } else {
        tab.cancel();
        toast(err?.message ?? 'Could not apply. Please try again.', 'error');
      }
    } finally {
      busy.current = false;
      setApplying(false);
    }
  }, [job]);

  return { apply, applying };
}
