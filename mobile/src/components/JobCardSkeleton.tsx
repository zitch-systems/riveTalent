// src/components/JobCardSkeleton.tsx — loading placeholder that mirrors a
// JobCard's silhouette. Shown while the feed's first page (or a filter change)
// is loading, instead of a single centered spinner, so the screen feels fast
// and the layout doesn't jump. The pulse stops when "reduce motion" is on.
import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { Card } from './ui';
import { useReduceMotion } from './motion';
import { radii, spacing, useTheme } from '@/theme';

function Block({ w, h, r = 6, o }: { w: number | string; h: number; r?: number; o: Animated.Value }) {
  const { colors } = useTheme();
  return <Animated.View style={{ width: w as number, height: h, borderRadius: r, backgroundColor: colors.surface3, opacity: o }} />;
}

export function JobCardSkeleton() {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const pulse = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (reduceMotion !== false) {
      pulse.setValue(0.8);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, reduceMotion]);

  return (
    <Card
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ padding: spacing[4], gap: spacing[3] }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
        <Animated.View style={{ width: 44, height: 44, borderRadius: radii.logo, backgroundColor: colors.surface3, opacity: pulse }} />
        <View style={{ flex: 1, gap: 8 }}>
          <Block w={'70%'} h={14} o={pulse} />
          <Block w={'45%'} h={11} o={pulse} />
        </View>
      </View>
      <Block w={'60%'} h={11} o={pulse} />
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        <Block w={64} h={20} r={10} o={pulse} />
        <Block w={84} h={20} r={10} o={pulse} />
        <Block w={56} h={20} r={10} o={pulse} />
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingTop: spacing[3],
          borderTopWidth: 1,
          borderTopColor: colors.border1,
        }}
      >
        <Block w={72} h={12} o={pulse} />
        <Block w={40} h={12} o={pulse} />
      </View>
    </Card>
  );
}

/** A short stack of skeletons for an initial/refetch loading state. */
export function JobListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading jobs" style={{ gap: spacing[3] }}>
      {Array.from({ length: count }).map((_, i) => (
        <JobCardSkeleton key={i} />
      ))}
    </View>
  );
}
