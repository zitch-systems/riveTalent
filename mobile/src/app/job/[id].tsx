// src/app/job/[id].tsx — phone job-detail route: header + shared body + fixed
// apply bar + success burst (handoff §3). Content lives in <JobDetailBody/>.
import React, { useEffect, useState } from 'react';
import { Alert, Animated, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, BadgeCheck, Bookmark, Check, Clock, ExternalLink, MapPin, SearchX, Share2, Zap } from 'lucide-react-native';
import { EmptyState, ResponsiveGradientBackground, TextButton, Txt } from '@/components/ui';
import { getReduceMotion, useReduceMotion } from '@/components/motion';
import { CompanyLogo } from '@/components/CompanyLogo';
import { BrandLoaderScreen } from '@/components/BrandLoader';
import { JobDetailBody } from '@/components/JobDetailBody';
import { SimilarRoles } from '@/components/SimilarRoles';
import { useJob, fetchApplyChannel, fetchTrackedApplyChannel } from '@/lib/jobs';
import { applyTarget, type ApplyTarget } from '@/lib/apply';
import { useProfile } from '@/lib/profile';
import { canApply, freeTrialBlockedMessage, isPaid } from '@/lib/entitlements';
import { evaluateFreeTrial } from '@/lib/free-trial';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useLightStatusBarOnFocus } from '@/lib/status-bar';
import { useAppStore } from '@/store/app';
import { useRecentJobs } from '@/store/recent-jobs';
import { toast } from '@/store/toast';
import { darkColors, fonts, lightColors, palette, radii, shadows, spacing, useTheme } from '@/theme';

// Translucent white icon button for the dark detail hero (§5.4).
function HeroIcon({ children, onPress, label }: { children: React.ReactNode; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        {
          width: 40,
          height: 40,
          borderRadius: radii.md,
          backgroundColor: pressed ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.10)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.16)',
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      {children}
    </Pressable>
  );
}

// Meta chip on the dark hero (region / type / level).
function HeroMeta({ icon, label }: { icon?: React.ReactNode; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }}>
      {icon}
      <Txt style={{ fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 17, color: darkColors.fg1 }}>{label}</Txt>
    </View>
  );
}

// Hand the user to the employer: open the company site, or compose the email.
// Dismissing the browser (or having no mail app) isn't an error worth surfacing.
async function openApplyTarget(target: ApplyTarget, role: string): Promise<void> {
  try {
    if (target.type === 'url') await WebBrowser.openBrowserAsync(target.value);
    else await Linking.openURL(`mailto:${target.value}?subject=${encodeURIComponent(`Application: ${role}`)}`);
  } catch {
    /* user dismissed / no handler */
  }
}

export default function JobDetail() {
  useLightStatusBarOnFocus();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { job, loading } = useJob(id);
  const saved = useAppStore((s) => (job ? s.saved.includes(job.id) : false));
  const applied = useAppStore((s) => (job ? job.id in s.applied : false));
  const toggleSaved = useAppStore((s) => s.toggleSaved);
  const applyTo = useAppStore((s) => s.applyTo);

  const addRecent = useRecentJobs((s) => s.add);
  const { profile, loading: profileLoading } = useProfile();
  // Real, server-hydrated count of the user's applications — the free-trial
  // allowance is measured against this (not a tamperable per-day counter).
  const usedApplications = useAppStore((s) => Object.keys(s.applied).length);
  const appliedHydrated = useAppStore((s) => s.hydrated);
  // Until the profile (registeredAt/plan) and applied rows have loaded, the
  // trial state is unknown — don't let an exhausted user start a doomed apply
  // that the server would reject with a confusing "sent → couldn't send".
  const gateLoading = isSupabaseConfigured && (profileLoading || !appliedHydrated);

  const [burst, setBurst] = useState(false);
  // Reduce Motion: the success check only fades in (no zoom, no spring).
  const reduceMotion = useReduceMotion() === true;
  // True while an apply that has to track-then-fetch the link is in flight.
  const [applying, setApplying] = useState(false);
  // One Animated.Value for the screen's lifetime (state, not a ref, so it can be read in render).
  const [burstAnim] = useState(() => new Animated.Value(0));

  // Record the view once the role resolves (for Home's "Recently viewed").
  useEffect(() => {
    if (job) addRecent(job);
  }, [job?.id, addRecent]);

  // Paid-only apply channel: apply_url/apply_email are no longer in the public
  // job row (server-side paywall, migration_v65) — entitled users fetch them
  // via the plan-checked RPC. Free users keep the in-app one-tap apply.
  const [channel, setChannel] = useState<{ applyUrl?: string; applyEmail?: string } | null>(null);
  useEffect(() => {
    let alive = true;
    if (job && isPaid(profile.plan)) {
      fetchApplyChannel(job.id).then((c) => { if (alive) setChannel(c); }).catch(() => {});
    } else {
      setChannel(null);
    }
    return () => { alive = false; };
  }, [job?.id, profile.plan]);

  useEffect(() => {
    if (!burst) return;
    burstAnim.setValue(0);
    // Reduced motion: fade the check in without the springy scale.
    if (getReduceMotion()) Animated.timing(burstAnim, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    else Animated.spring(burstAnim, { toValue: 1, useNativeDriver: true, friction: 5, tension: 120 }).start();
    const t = setTimeout(() => setBurst(false), 1100);
    return () => clearTimeout(t);
  }, [burst, burstAnim]);

  if (loading) {
    return <BrandLoaderScreen label="Loading role…" />;
  }

  if (!job) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgApp, alignItems: 'center', justifyContent: 'center', padding: spacing.screenX }}>
        <EmptyState
          icon={<SearchX size={18} color={colors.primaryInk} />}
          title="Job not found."
          description="This role may have closed or been removed."
          action={<TextButton label="Go back" onPress={() => router.back()} />}
        />
      </SafeAreaView>
    );
  }

  const target = applyTarget({
    applyUrl: job.applyUrl ?? channel?.applyUrl,
    applyEmail: job.applyEmail ?? channel?.applyEmail,
  });

  async function onApply() {
    if (applied || !job || gateLoading || applying) return;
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
    if (target) {
      // External application: open the company site / email, then track it.
      await openApplyTarget(target, job.role);
      void applyTo(job); // applyTo now bumps the daily counter itself (new applies only)
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast('Tracked in your applications.', 'success');
      return;
    }
    // No link in hand: a free-plan user (the apply channel is a paid field), or
    // a paid user whose channel hasn't loaded yet. The employer's link is only
    // released for a job the user has already tracked, so track first, then
    // ask for it — the order the web uses.
    setApplying(true);
    try {
      const tracked = await applyTo(job);
      if (!tracked) return; // the store has already told the user why
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const channel = isSupabaseConfigured ? await fetchTrackedApplyChannel(job.id) : null;
      const next = applyTarget({ applyUrl: channel?.applyUrl, applyEmail: channel?.applyEmail });
      if (next) {
        await openApplyTarget(next, job.role);
        toast('Tracked in your applications.', 'success');
      } else {
        setBurst(true);
      }
    } finally {
      setApplying(false);
    }
  }

  async function onShare() {
    if (!job) return;
    try {
      await Share.share({
        message: `${job.role} at ${job.company} — found on RiveTalent AI. https://www.rivetalent.com/jobs/${job.id}`,
      });
    } catch {
      /* user dismissed the share sheet */
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgApp }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.screenX, paddingBottom: 130 + insets.bottom, gap: spacing[4] }}
      >
        {/* Dark hero (§5.4): actions + logo + role + verified + meta chips,
            bled full-width and reaching under the status bar. */}
        <View
          style={{
            marginHorizontal: -spacing.screenX,
            paddingHorizontal: spacing.screenX,
            paddingTop: insets.top + spacing[3],
            paddingBottom: spacing[5],
            borderBottomLeftRadius: radii.xl,
            borderBottomRightRadius: radii.xl,
            overflow: 'hidden',
            gap: spacing[4],
          }}
        >
          <ResponsiveGradientBackground start={palette.navy} end={palette.navyDeep} />

          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <HeroIcon onPress={() => router.back()} label="Back">
              <ArrowLeft size={18} color={palette.white} />
            </HeroIcon>
            <View style={{ flexDirection: 'row', gap: spacing[2] }}>
              <HeroIcon onPress={onShare} label="Share">
                <Share2 size={17} color={palette.white} />
              </HeroIcon>
              <HeroIcon onPress={() => toggleSaved(job.id)} label={saved ? 'Remove from saved' : 'Save'}>
                {/* Saved = filled light blue, readable on the navy hero. */}
                <Bookmark size={18} color={saved ? palette.brand300 : palette.white} fill={saved ? palette.brand300 : 'transparent'} />
              </HeroIcon>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
            <CompanyLogo job={job} size={56} radius={radii.lg} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Txt
                accessibilityRole="header"
                style={{ flexShrink: 1, fontFamily: fonts.displayExtrabold, fontSize: 22, lineHeight: 28, letterSpacing: -0.4, color: palette.white }}
                numberOfLines={3}
              >
                {job.role}
              </Txt>
              <Txt numberOfLines={1} style={{ fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19, color: darkColors.fg2, marginTop: 4 }}>
                {job.company}
              </Txt>
              {job.verified ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(22,163,74,0.18)', borderWidth: 1, borderColor: 'rgba(74,222,128,0.32)' }}>
                  <BadgeCheck size={13} color={darkColors.successText} />
                  <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 12, color: darkColors.successText }}>Direct ATS source</Txt>
                </View>
              ) : null}
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <HeroMeta icon={<MapPin size={13} color={darkColors.fg2} />} label={job.location.replace(/^Remote · /, '')} />
            <HeroMeta icon={<Clock size={13} color={darkColors.fg2} />} label={job.type} />
            <HeroMeta label={job.level} />
          </View>
        </View>

        <JobDetailBody job={job} showCompanyRow={false} showMeta={false} />
        <SimilarRoles job={job} />
      </ScrollView>

      {/* fixed apply bar */}
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          flexDirection: 'row',
          gap: spacing[3],
          paddingHorizontal: spacing.screenX,
          paddingTop: spacing[3],
          paddingBottom: Math.max(spacing[3], insets.bottom),
          backgroundColor: colors.bgCard,
          borderTopWidth: 1,
          borderTopColor: colors.border1,
        }}
      >
        <Pressable
          onPress={() => toggleSaved(job.id)}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save'}
          accessibilityState={{ selected: saved }}
          style={({ pressed }) => [
            {
              width: 48,
              height: 48,
              borderRadius: radii.md,
              borderWidth: 1,
              borderColor: saved ? colors.primary : colors.border2,
              backgroundColor: saved ? colors.primarySoft : pressed ? colors.bgSection : colors.bgCard,
              alignItems: 'center',
              justifyContent: 'center',
            },
          ]}
        >
          <Bookmark size={20} color={saved ? colors.primaryInk : colors.fg3} fill={saved ? colors.primaryInk : 'transparent'} />
        </Pressable>

        <Pressable
          onPress={onApply}
          disabled={applied || gateLoading || applying}
          accessibilityRole="button"
          accessibilityState={{ disabled: applied || gateLoading || applying, busy: gateLoading || applying }}
          style={({ pressed }) => [
            {
              flex: 1,
              height: 48,
              borderRadius: radii.md,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: spacing[2],
              // Darker green fill keeps the white label above 4.5:1.
              backgroundColor: applied ? lightColors.successText : colors.primary,
              opacity: gateLoading && !applied ? 0.55 : 1,
            },
            applied ? undefined : shadows.primary,
            pressed && { backgroundColor: palette.brand700 },
          ]}
        >
          {applied ? <Check size={18} color={palette.white} /> : target ? <ExternalLink size={18} color={palette.white} /> : <Zap size={18} color={palette.white} fill={palette.white} />}
          <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 15, color: palette.white }}>
            {applied ? 'Applied' : gateLoading ? 'Checking…' : target ? 'Apply on company site' : 'Apply in one tap'}
          </Txt>
        </Pressable>
      </View>

      {/* success burst */}
      {burst ? (
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              width: 96,
              height: 96,
              borderRadius: 48,
              backgroundColor: colors.success,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: burstAnim,
              transform: [{ scale: burstAnim.interpolate({ inputRange: [0, 1], outputRange: reduceMotion ? [1, 1] : [0.4, 1] }) }],
            }}
          >
            <Check size={48} color={palette.white} strokeWidth={3} />
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}
