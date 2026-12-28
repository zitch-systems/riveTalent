// src/components/BrandLoader.tsx — branded loading state.
// The Match Link mark sits inside a thin track while a blue arc orbits it and
// the two rings take turns (a gentle alternating pulse), the same motion as
// the web BrandLoader. With "reduce motion" on, the arc and the pulse stay
// still and the static mark remains. Animations use the native driver.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fonts, palette, useTheme } from '@/theme';
import { MarkRing, MARK_ASPECT } from './BrandMark';
import { useReduceMotion } from './motion';
import { Txt } from './ui';

// The web's ease-standard curve, cubic-bezier(0.2, 0, 0, 1).
const EASE_STANDARD = Easing.bezier(0.2, 0, 0, 1);

export function BrandLoader({ size = 60, label }: { size?: number; label?: string }) {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReduceMotion();
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // null = not read yet; true = the user turned motion off.
    if (reduceMotion !== false) {
      spin.setValue(0);
      pulse.setValue(0);
      return;
    }
    const orbit = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: true }),
    );
    const turns = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 800, easing: EASE_STANDARD, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 800, easing: EASE_STANDARD, useNativeDriver: true }),
      ]),
    );
    orbit.start();
    turns.start();
    return () => {
      orbit.stop();
      turns.stop();
    };
  }, [reduceMotion, spin, pulse]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  // Ring A fades while ring B returns, then they swap.
  const opacityA = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.38] });
  const opacityB = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.38, 1] });
  const still = reduceMotion !== false;

  const markWidth = size * 0.56;
  const markHeight = markWidth / MARK_ASPECT;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Loading'}
      accessibilityState={{ busy: true }}
      style={{ alignItems: 'center', gap: 16 }}
    >
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {/* Track (fixed) */}
        <Svg width={size} height={size} viewBox="0 0 64 64" style={{ position: 'absolute' }}>
          <Circle cx={32} cy={32} r={30} fill="none" stroke={colors.border1} strokeWidth={2} />
        </Svg>
        {/* Orbiting blue arc */}
        <Animated.View style={{ position: 'absolute', width: size, height: size, transform: [{ rotate }] }}>
          <Svg width={size} height={size} viewBox="0 0 64 64">
            <Circle
              cx={32}
              cy={32}
              r={30}
              fill="none"
              stroke={palette.brand600}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray="44 200"
            />
          </Svg>
        </Animated.View>

        {/* The mark, split into its two rings so each can pulse on its own. */}
        <View style={{ width: markWidth, height: markHeight }}>
          <Animated.View style={{ position: 'absolute', top: 0, left: 0, opacity: still ? 1 : opacityA }}>
            <MarkRing side="left" width={markWidth} color={isDark ? palette.white : palette.navy} />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', top: 0, left: 0, opacity: still ? 1 : opacityB }}>
            <MarkRing side="right" width={markWidth} color={palette.brand600} />
          </Animated.View>
        </View>
      </View>

      {label ? (
        <Txt variant="meta" color={colors.fg3} style={{ fontFamily: fonts.bodyMedium, fontSize: 14 }}>
          {label}
        </Txt>
      ) : null}
    </View>
  );
}

/** Full-screen centered brand loader (for whole-screen loading states). */
export function BrandLoaderScreen({ label }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgApp }}>
      <BrandLoader label={label} />
    </View>
  );
}
