// src/components/MatchRing.tsx — circular score ring (0-100), like the web
// MatchRing: a surface-3 track and an arc coloured by band (75+ success,
// 50+ primary, below that warning). The value is always printed, so the
// colour is never the only signal. RN has no conic-gradient, so we draw an
// SVG track + progress arc (strokeDasharray), rotated to start at 12 o'clock.
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fonts, useTheme } from '@/theme';

export function MatchRing({
  pct,
  size = 78,
  stroke = 7,
  label = 'Score',
}: {
  pct: number;
  size?: number;
  stroke?: number;
  /** What the number is, for screen readers ("Match", "CV score"). */
  label?: string;
}) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = c * (1 - clamped / 100);
  const center = size / 2;
  const arc = clamped >= 75 ? colors.success : clamped >= 50 ? colors.primary : colors.warning;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${label}: ${clamped} percent`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={center} cy={center} r={r} stroke={colors.surface3} strokeWidth={stroke} fill="none" />
        <Circle
          cx={center}
          cy={center}
          r={r}
          stroke={arc}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <Text
        style={{
          fontFamily: fonts.displayExtrabold,
          fontSize: size * 0.26,
          lineHeight: size * 0.3,
          letterSpacing: -0.02 * size * 0.26,
          color: colors.fg1,
        }}
      >
        {clamped}
        <Text style={{ fontFamily: fonts.displayBold, fontSize: size * 0.16, color: colors.fg4 }}>%</Text>
      </Text>
    </View>
  );
}
