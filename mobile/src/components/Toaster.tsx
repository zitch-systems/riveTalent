// src/components/Toaster.tsx — renders the current global toast (store/toast)
// above the bottom nav. Mounted once in the root layout so toast() works from
// any screen. An inverse (navy) card with a tone icon, so success and error
// never rely on colour alone.
//
// Messages wrap to three lines, so a recovery step (who to email, what to
// retry) is never cut off. Success and info toasts stay for 6 seconds; errors
// stay until dismissed. Tapping a toast dismisses it.
import React, { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Info, X } from 'lucide-react-native';
import { useToastStore } from '@/store/toast';
import { darkColors, fonts, lightColors, radii, shadows, touch, useTheme } from '@/theme';
import { getReduceMotion, useReduceMotion } from './motion';
import { Txt } from './ui';

/** How long a success or info toast stays up. Errors wait for a tap. */
const TOAST_MS = 6000;

export function Toaster() {
  const current = useToastStore((s) => s.current);
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  // One Animated.Value for the component's lifetime.
  const [anim] = useState(() => new Animated.Value(0));
  const reduceMotion = useReduceMotion() === true;

  // Fade out, then clear the store, unless a newer toast has replaced this
  // one in the meantime (show() during the fade restarts the animation).
  const dismiss = useCallback(
    (id: number) => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }).start(({ finished }) => {
        const store = useToastStore.getState();
        if (finished && store.current?.id === id) store.hide();
      });
    },
    [anim],
  );

  useEffect(() => {
    if (!current) return;
    // Android reads the live region below; iOS needs an explicit announcement.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(current.message);
    anim.setValue(0);
    if (getReduceMotion()) {
      Animated.timing(anim, { toValue: 1, duration: 150, useNativeDriver: true }).start();
    } else {
      Animated.spring(anim, { toValue: 1, useNativeDriver: true, friction: 9, tension: 90 }).start();
    }
    if (current.variant === 'error') return;
    const id = current.id;
    const t = setTimeout(() => dismiss(id), TOAST_MS);
    return () => clearTimeout(t);
    // show() always stores a new object, so this runs once per toast.
  }, [anim, current, dismiss]);

  if (!current) return null;

  // The card is inverse (navy in light mode, white in dark), so its icon uses
  // the other theme's ink colours to stay readable on it.
  const onPill = isDark ? lightColors : darkColors;
  const iconColor =
    current.variant === 'success' ? onPill.successText : current.variant === 'error' ? onPill.dangerText : onPill.primaryInk;
  const Icon = current.variant === 'success' ? Check : current.variant === 'error' ? X : Info;
  const id = current.id;

  return (
    // box-none: only the toast itself takes touches, never the strip around it.
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: insets.bottom + 78,
        alignItems: 'center',
        paddingHorizontal: 24,
        opacity: anim,
        transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [reduceMotion ? 0 : 16, 0] }) }],
      }}
    >
      <Pressable
        onPress={() => dismiss(id)}
        accessibilityRole="button"
        accessibilityLabel={current.message}
        accessibilityHint="Dismisses the message"
        accessibilityLiveRegion="polite"
        style={({ pressed }) => [
          {
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 8,
            maxWidth: '100%',
            minHeight: touch.min,
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderRadius: radii.lg,
            backgroundColor: colors.inverse,
          },
          shadows.raised,
          pressed && { opacity: 0.9 },
        ]}
      >
        {/* Centred on the first line (19pt line, 16pt icon). */}
        <Icon size={16} color={iconColor} strokeWidth={2.5} style={{ marginTop: 1.5 }} />
        <Txt numberOfLines={3} style={{ flexShrink: 1, color: colors.onInverse, fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 19 }}>
          {current.message}
        </Txt>
      </Pressable>
    </Animated.View>
  );
}
