// src/lib/use-apply.ts — applying to a job, shared by the phone detail screen
// and the tablet pane so both gate, record and open the employer's page alike.
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { applyTarget, type ApplyTarget } from './apply';
import { applyAndOpen, openEmployerPage, type ApplyOutcome } from './apply-flow';
import { canApply, freeTrialBlockedMessage, isPaid } from './entitlements';
import { evaluateFreeTrial } from './free-trial';
import { fetchApplyChannel, fetchTrackedApplyChannel } from './jobs';
import { useProfile } from './profile';
import { isSupabaseConfigured } from './supabase';
import type { Job } from './types';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';

// Hand the user to the employer: open the company site, or compose the email.
// False when there is no browser or mail app to take it.
async function openApplyTarget(target: ApplyTarget, role: string): Promise<boolean> {
  try {
    if (target.type === 'url') await WebBrowser.openBrowserAsync(target.value);
    else await Linking.openURL(`mailto:${target.value}?subject=${encodeURIComponent(`Application: ${role}`)}`);
    return true;
  } catch {
    return false;
  }
}

export function useApply(job: Job | null) {
  const router = useRouter();
  const { profile, loading: profileLoading } = useProfile();
  const applied = useAppStore((s) => (job ? job.id in s.applied : false));
  const applyTo = useAppStore((s) => s.applyTo);
  // Real, server-hydrated count of the user's applications — the free-trial
  // allowance is measured against this (not a tamperable per-day counter).
  const usedApplications = useAppStore((s) => Object.keys(s.applied).length);
  const appliedHydrated = useAppStore((s) => s.hydrated);
  // Until the profile (registeredAt/plan) and applied rows have loaded, the
  // trial state is unknown — don't let an exhausted user start a doomed apply
  // that the server would reject with a confusing "sent → couldn't send".
  const gateLoading = isSupabaseConfigured && (profileLoading || !appliedHydrated);

  // The job an apply is in flight for. The tablet pane reuses this hook across
  // selections, so busy state and the paid link are kept per job id.
  const [busyId, setBusyId] = useState<string | null>(null);
  const inFlight = useRef<string | null>(null);

  // Paid-only apply channel: apply_url/apply_email are no longer in the public
  // job row (server-side paywall, migration_v65) — entitled users fetch them
  // via the plan-checked RPC.
  const [channel, setChannel] = useState<{ jobId: string; applyUrl?: string; applyEmail?: string } | null>(null);
  useEffect(() => {
    let alive = true;
    if (job && isPaid(profile.plan)) {
      const jobId = job.id;
      fetchApplyChannel(jobId).then((c) => { if (alive) setChannel(c && { jobId, ...c }); }).catch(() => {});
    } else {
      setChannel(null);
    }
    return () => { alive = false; };
  }, [job?.id, profile.plan]);

  const paid = channel && channel.jobId === job?.id ? channel : null;
  const target = job
    ? applyTarget({ applyUrl: job.applyUrl ?? paid?.applyUrl, applyEmail: job.applyEmail ?? paid?.applyEmail })
    : null;

  const stepsFor = (current: Job) => ({
    known: target,
    fetchChannel: () => fetchTrackedApplyChannel(current.id),
    open: (next: ApplyTarget) => openApplyTarget(next, current.role),
  });

  async function whileBusy<T>(jobId: string, work: () => Promise<T>): Promise<T | undefined> {
    if (inFlight.current === jobId) return undefined;
    inFlight.current = jobId;
    setBusyId(jobId);
    try {
      return await work();
    } finally {
      // The tablet pane may have started another job's apply since.
      if (inFlight.current === jobId) {
        inFlight.current = null;
        setBusyId(null);
      }
    }
  }

  function offerRetry(current: Job) {
    Alert.alert('Application saved', "Your application was saved, but we couldn't open the employer's page.", [
      { text: 'Not now', style: 'cancel' },
      { text: 'Try again', onPress: () => void reopen(current) },
    ]);
  }

  // Already applied: open the employer's page again, recording nothing.
  async function reopen(current: Job) {
    const opened = await whileBusy(current.id, () => openEmployerPage(stepsFor(current)));
    if (opened === false) offerRetry(current);
  }

  /** Resolves to what happened on a first apply, otherwise undefined. */
  async function apply(): Promise<ApplyOutcome | undefined> {
    if (!job) return;
    if (applied) {
      await reopen(job);
      return;
    }
    if (gateLoading) return;
    // Free plan: 3 applications within the first week, then subscribe (paid
    // is unlimited). Mirrors the web free-trial gate.
    const trialCtx = { registeredAt: profile.registeredAt, used: usedApplications };
    if (isSupabaseConfigured && !canApply(profile.plan, trialCtx)) {
      const trial = evaluateFreeTrial(trialCtx);
      Alert.alert(
        trial.windowExpired ? 'Free trial ended' : 'Free limit reached',
        freeTrialBlockedMessage(trial),
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Subscribe', onPress: () => router.push('/profile/plans') },
        ],
      );
      return;
    }
    // On a failed write the store has already told the user why.
    const outcome = await whileBusy(job.id, () => applyAndOpen({ ...stepsFor(job), record: () => applyTo(job) }));
    if (outcome === 'opened') toast('Tracked in your applications.', 'success');
    // Demo roles have no employer behind them, so there is nothing to retry.
    else if (outcome === 'not-opened' && isSupabaseConfigured) offerRetry(job);
    return outcome;
  }

  return { apply, applied, target, gateLoading, applying: busyId !== null && busyId === job?.id };
}
