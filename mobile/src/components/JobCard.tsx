// src/components/JobCard.tsx — the feed job card, styled like the web job
// card: 16px card, bold role, company and meta in ink-3, neutral tag badges
// and a hairline footer with salary and age. The company shown is whatever
// the data layer provides (masked employers arrive as "Hidden Company").
// Memoised (see export below): the feed FlatList re-renders on every search
// keystroke / store change, and without memo every mounted card re-ran its
// mount animation and rebuilt its subtree. `job` references are stable across
// parent renders, so React.memo's shallow compare skips untouched rows.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { BadgeCheck, Bookmark } from 'lucide-react-native';
import type { Job } from '@/lib/types';
import { useAppStore } from '@/store/app';
import { fonts, radii, spacing, useTheme } from '@/theme';
import { Card, Pill, Txt } from './ui';
import { CompanyLogo } from './CompanyLogo';
import { getReduceMotion } from './motion';

function JobCardImpl({ job }: { job: Job }) {
  const { colors } = useTheme();
  const router = useRouter();
  const saved = useAppStore((s) => s.saved.includes(job.id));
  const toggleSaved = useAppStore((s) => s.toggleSaved);

  // Subtle fade + rise as the card mounts (incl. as it scrolls into view).
  // Skipped when the user has asked the OS to reduce motion.
  const enter = useRef(new Animated.Value(getReduceMotion() ? 1 : 0)).current;
  useEffect(() => {
    if (getReduceMotion()) {
      enter.setValue(1);
      return;
    }
    Animated.timing(enter, { toValue: 1, duration: 240, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }).start();
  }, [enter]);
  const salaryMissing = job.salary === 'Salary not listed';

  return (
    <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      {/* The card is a plain surface holding two sibling press targets (open
          the job, save it), so no pressable is nested inside another. */}
      <Card style={{ padding: 0 }}>
        <Pressable
          onPress={() => router.push({ pathname: '/job/[id]', params: { id: job.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${job.role} at ${job.company}, ${job.location}, ${job.salary}`}
          accessibilityHint="Opens the job details"
          style={({ pressed }) => [
            // Inner radius = card radius minus its 1px border, so the pressed tint fits.
            { padding: spacing[4], gap: spacing[3], borderRadius: radii.lg - 1 },
            pressed && { backgroundColor: colors.bgSection },
          ]}
        >
          {/* Top row (right padding leaves room for the save button) */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3], paddingRight: 36 }}>
            <CompanyLogo job={job} size={44} />
            <View style={{ flex: 1, paddingTop: 1 }}>
              <Txt variant="cardTitle" color={colors.fg1} numberOfLines={2}>
                {job.role}
              </Txt>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 }}>
                <Txt
                  variant="meta"
                  color={colors.fg3}
                  numberOfLines={1}
                  style={{ flexShrink: 1, fontFamily: fonts.bodyMedium }}
                >
                  {job.company}
                </Txt>
                {job.verified ? <BadgeCheck size={14} color={colors.success} /> : null}
              </View>
            </View>
          </View>

          <Txt variant="meta" color={colors.fg3}>
            {[job.location, job.type, job.level].filter(Boolean).join(' · ')}
          </Txt>
          {/* Tags: neutral badges; the lead skill gets the soft primary tone. */}
          {job.tags.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {job.tags.map((t) => (
                <Pill
                  key={t.label}
                  label={t.label}
                  small
                  bg={t.variant === 'blue' ? colors.primarySoft : colors.bgSection}
                  fg={t.variant === 'blue' ? colors.primarySoftInk : colors.fg2}
                  border={t.variant === 'blue' ? undefined : colors.border1}
                />
              ))}
            </View>
          ) : null}

          {/* Footer */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing[3],
              paddingTop: spacing[3],
              borderTopWidth: 1,
              borderTopColor: colors.border1,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3, flexShrink: 1 }}>
              <Txt
                numberOfLines={1}
                style={{ fontFamily: salaryMissing ? fonts.body : fonts.displayBold, fontSize: 13, lineHeight: 18 }}
                color={salaryMissing ? colors.fg4 : colors.fg1}
              >
                {job.salary}
              </Txt>
              <Txt variant="meta" color={colors.fg4}>
                {salaryMissing ? '' : job.per}
              </Txt>
            </View>
            <Txt variant="meta" color={colors.fg4} style={{ fontSize: 12 }}>
              {job.time}
            </Txt>
          </View>
        </Pressable>

        <Pressable
          hitSlop={4}
          onPress={() => toggleSaved(job.id)}
          accessibilityRole="button"
          accessibilityLabel={saved ? `Remove ${job.role} from saved` : `Save ${job.role}`}
          accessibilityState={{ selected: saved }}
          style={({ pressed }) => [
            {
              position: 'absolute',
              top: 8,
              right: 8,
              width: 40,
              height: 40,
              borderRadius: radii.md,
              alignItems: 'center',
              justifyContent: 'center',
            },
            pressed && { backgroundColor: colors.primarySoft },
          ]}
        >
          <Bookmark size={20} color={saved ? colors.primary : colors.fg4} fill={saved ? colors.primary : 'transparent'} />
        </Pressable>
      </Card>
    </Animated.View>
  );
}

export const JobCard = React.memo(JobCardImpl);
