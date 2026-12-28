// src/app/job/[id].tsx — phone job-detail route: header + shared body + fixed
// apply bar + success burst (handoff §3). Content lives in <JobDetailBody/>.
import React, { useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Bookmark, Building2, Check, Clock, ExternalLink, MapPin, SearchX, Share2, TriangleAlert, Zap } from 'lucide-react-native';
import { EmptyState, ResponsiveGradientBackground, TextButton, Txt } from '@/components/ui';
import { getReduceMotion, useReduceMotion } from '@/components/motion';
import { CompanyLogo } from '@/components/CompanyLogo';
import { BrandLoaderScreen } from '@/components/BrandLoader';
import { JobDetailBody } from '@/components/JobDetailBody';
import { SimilarRoles } from '@/components/SimilarRoles';
import { useJob } from '@/lib/jobs';
import { useApply } from '@/lib/use-apply';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useLightStatusBarOnFocus } from '@/lib/status-bar';
import { useAppStore } from '@/store/app';
import { useRecentJobs } from '@/store/recent-jobs';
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

export default function JobDetail() {
  useLightStatusBarOnFocus();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const { job, loading, error, reload } = useJob(id);
  const saved = useAppStore((s) => (job ? s.saved.includes(job.id) : false));
  const toggleSaved = useAppStore((s) => s.toggleSaved);
  const { apply, applied, target, gateLoading, applying } = useApply(job);

  const addRecent = useRecentJobs((s) => s.add);

  const [burst, setBurst] = useState(false);
  // Reduce Motion: the success check only fades in (no zoom, no spring).
  const reduceMotion = useReduceMotion() === true;
  // One Animated.Value for the screen's lifetime (state, not a ref, so it can be read in render).
  const [burstAnim] = useState(() => new Animated.Value(0));

  // Record the view once the role resolves (for Home's "Recently viewed").
  useEffect(() => {
    if (job) addRecent(job);
  }, [job?.id, addRecent]);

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

  if (!job && error) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgApp, alignItems: 'center', justifyContent: 'center', padding: spacing.screenX }}>
        <EmptyState
          icon={<TriangleAlert size={18} color={colors.warnText} />}
          title="Couldn't load this role"
          description="Check your connection, then try again."
          action={
            <View style={{ flexDirection: 'row', gap: spacing[3] }}>
              <TextButton label="Try again" onPress={reload} />
              <TextButton label="Go back" tone="neutral" onPress={() => router.back()} />
            </View>
          }
        />
      </SafeAreaView>
    );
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

  async function onApply() {
    // Demo roles without a link still get the success check.
    if ((await apply()) === 'not-opened' && !isSupabaseConfigured) setBurst(true);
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
        {/* Dark hero (§5.4): actions + logo + role + source + meta chips,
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
              {job.companyBoard ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(22,163,74,0.18)', borderWidth: 1, borderColor: 'rgba(74,222,128,0.32)' }}>
                  <Building2 size={13} color={darkColors.successText} />
                  <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 12, color: darkColors.successText }}>Company hiring board</Txt>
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
          disabled={applying || (gateLoading && !applied)}
          accessibilityRole="button"
          accessibilityLabel={applied ? 'Applied. Open application link' : undefined}
          accessibilityState={{ disabled: applying || (gateLoading && !applied), busy: applying || (gateLoading && !applied) }}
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
              opacity: applying || (gateLoading && !applied) ? 0.55 : 1,
            },
            applied ? undefined : shadows.primary,
            pressed && (applied ? { opacity: 0.9 } : { backgroundColor: palette.brand700 }),
          ]}
        >
          {applied ? <Check size={18} color={palette.white} /> : target ? <ExternalLink size={18} color={palette.white} /> : <Zap size={18} color={palette.white} fill={palette.white} />}
          <Txt style={{ fontFamily: fonts.displaySemibold, fontSize: 15, color: palette.white }}>
            {applied ? 'Open application link' : gateLoading ? 'Checking…' : target ? 'Apply on company site' : 'Apply in one tap'}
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
