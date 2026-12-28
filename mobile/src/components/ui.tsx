// src/components/ui.tsx — the shared primitive library for RiveTalent AI mobile.
// Everything theme-aware (light/dark) and built from the design tokens, which
// mirror the web design system (docs/RIVETALENT_DESIGN_SYSTEM.md): 10px
// controls, 16px cards, pill chips and badges, 44px minimum touch targets.
import React from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Platform,
  Pressable,
  type PressableProps,
  RefreshControl,
  ScrollView,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  TextInput,
  type TextInputProps,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Image } from 'expo-image';
import { fonts, fontSizes, palette, radii, shadows, spacing, touch, tracking, useTheme } from '@/theme';

/* ------------------------------------------------------------------ Txt -- */
type TxtVariant =
  | 'screenTitle' // big screen header
  | 'h1' // auth heading
  | 'h2' // section / greeting
  | 'h3'
  | 'cardTitle'
  | 'body'
  | 'bodyLg'
  | 'label'
  | 'meta'
  | 'eyebrow'
  | 'stat';

// The web type scale: page title 26 extrabold, section 18, card title 15.5
// bold (job role), body 15, meta 13, eyebrow 12 bold uppercase (0.14em).
const VARIANT: Record<TxtVariant, { font: string; size: number; lh: number; ls?: number; upper?: boolean }> = {
  screenTitle: { font: fonts.displayExtrabold, size: fontSizes.xl, lh: 1.15, ls: -0.6 },
  h1: { font: fonts.displayExtrabold, size: fontSizes.xl, lh: 1.15, ls: -0.6 },
  h2: { font: fonts.displayBold, size: fontSizes.md, lh: 1.25, ls: -0.3 },
  h3: { font: fonts.displayBold, size: fontSizes.base, lh: 1.3, ls: -0.15 },
  cardTitle: { font: fonts.displayBold, size: 15.5, lh: 1.3, ls: -0.15 },
  bodyLg: { font: fonts.body, size: fontSizes.base, lh: 1.55 },
  body: { font: fonts.body, size: fontSizes.body, lh: 1.55 },
  label: { font: fonts.displaySemibold, size: fontSizes.meta, lh: 1.3 },
  meta: { font: fonts.body, size: fontSizes.meta, lh: 1.4 },
  eyebrow: { font: fonts.displayBold, size: fontSizes.xs, lh: 1.3, ls: tracking.eyebrow, upper: true },
  stat: { font: fonts.displayExtrabold, size: 22, lh: 1.1, ls: -0.4 },
};

const HEADING_VARIANTS = new Set<TxtVariant>(['screenTitle', 'h1', 'h2']);

export function Txt({
  variant = 'body',
  color,
  center,
  numberOfLines,
  style,
  children,
  ...rest
}: {
  variant?: TxtVariant;
  color?: string;
  center?: boolean;
  numberOfLines?: number;
  // TextProps['style'] is already StyleProp<TextStyle>; don't re-wrap it.
  style?: TextProps['style'];
  children?: React.ReactNode;
} & Omit<TextProps, 'style'>) {
  const { colors } = useTheme();
  const v = VARIANT[variant];
  const fallback =
    variant === 'body' || variant === 'bodyLg' ? colors.fg2 : variant === 'meta' || variant === 'eyebrow' ? colors.fg3 : colors.fg1;
  // Screen and section titles are announced as headings by default, so screen
  // reader users can jump between them. A caller can still override the role.
  const headingRole = HEADING_VARIANTS.has(variant) ? ({ accessibilityRole: 'header' } as const) : null;
  return (
    <Text
      {...headingRole}
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: v.font,
          fontSize: v.size,
          lineHeight: Math.round(v.size * v.lh),
          letterSpacing: v.ls ?? 0,
          color: color ?? fallback,
          textTransform: v.upper ? 'uppercase' : 'none',
        },
        center && { textAlign: 'center' },
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}

/* --------------------------------------------------------------- Screen -- */
export function Screen({
  children,
  scroll,
  padded = true,
  edges = ['top'],
  contentStyle,
  refreshing,
  onRefresh,
  ...rest
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
  refreshing?: boolean;
  onRefresh?: () => void;
} & ViewProps) {
  const { colors } = useTheme();
  const pad = padded ? { paddingHorizontal: spacing.screenX } : null;
  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: colors.bgApp }]} {...rest}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[pad, { paddingBottom: spacing[10] }, contentStyle]}
          refreshControl={
            onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} /> : undefined
          }
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/* ----------------------------------------------------------------- Card -- */
export function Card({ style, children, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.bgCard,
          borderRadius: radii.lg,
          borderWidth: 1,
          borderColor: colors.border1,
        },
        shadows.card,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

/* --------------------------------------------------------------- Button -- */
type ButtonVariant = 'primary' | 'accent' | 'success' | 'ghost';

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading,
  disabled,
  icon,
  style,
  full = true,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  full?: boolean;
}) {
  const { colors } = useTheme();
  // 'accent' was the retired orange; it now renders as primary so existing
  // call sites keep one action colour. 'ghost' is the web's secondary button.
  const bg: Record<ButtonVariant, string> = {
    primary: colors.primary,
    accent: colors.primary,
    success: colors.success,
    ghost: colors.bgCard,
  };
  const fg = variant === 'ghost' ? colors.fg1 : '#ffffff';
  const shadow = variant === 'success' ? undefined : shadows.xs;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={({ pressed }) => [
        {
          height: 48,
          borderRadius: radii.md,
          backgroundColor: bg[variant],
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing[2],
          paddingHorizontal: spacing[5],
          alignSelf: full ? 'stretch' : 'flex-start',
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: colors.border2,
          opacity: disabled ? 0.55 : 1,
        },
        shadow,
        pressed && { opacity: disabled ? 0.55 : 0.9, transform: [{ scale: 0.985 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon}
          <Text style={{ fontFamily: fonts.displaySemibold, fontSize: 15, letterSpacing: -0.1, color: fg }}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

/* -------------------------------------------------- IconButton (square) -- */
// An icon-only button has no visible text, so its spoken name is required:
// every call site must say what it does ("Go back", "Close", "Filters").
export function IconButton({
  children,
  onPress,
  size = 40,
  style,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  // Extend the touch area to at least 44pt without changing the visual size.
  const slop = Math.max(0, Math.ceil((touch.min - size) / 2));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={slop}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: radii.md,
          backgroundColor: pressed ? colors.bgSection : colors.bgCard,
          borderWidth: 1,
          borderColor: colors.border2,
          alignItems: 'center',
          justifyContent: 'center',
        },
        pressed && { transform: [{ scale: 0.96 }] },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Chip -- */
// A 44pt-tall pressable that draws the 36pt pill inside it, so the whole
// touch target is part of the layout (Android delivers no touches to hitSlop
// outside a parent's bounds). Rows of chips use rowGap 0 to keep an 8pt
// visual gap between wrapped lines.
export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={{ height: touch.min, justifyContent: 'center' }}
    >
      {({ pressed }) => (
        <View
          style={{
            height: 36,
            paddingHorizontal: 14,
            borderRadius: radii.pill,
            alignItems: 'center',
            justifyContent: 'center',
            // Active matches the web's .chip.active: the inverse pair (navy with
            // white text in light mode, near-white with navy text in dark), so
            // the label keeps well over 4.5:1 contrast in both themes.
            backgroundColor: active ? colors.inverse : pressed ? colors.primarySoft : colors.bgCard,
            borderWidth: 1,
            borderColor: active ? colors.inverse : pressed ? colors.primary : colors.border2,
          }}
        >
          <Text
            style={{
              fontFamily: active ? fonts.displaySemibold : fonts.displayMedium,
              fontSize: 13,
              color: active ? colors.onInverse : colors.fg2,
            }}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/* ----------------------------------------------------------------- Pill -- */
// Generic status pill (verified / match / application status / tags). `small`
// only tightens the padding: the label stays at the 12px minimum for text.
export function Pill({
  label,
  bg,
  fg,
  border,
  icon,
  small,
}: {
  label: string;
  bg: string;
  fg: string;
  border?: string;
  icon?: React.ReactNode;
  small?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        minHeight: small ? 20 : 24,
        paddingHorizontal: small ? 8 : 10,
        paddingVertical: small ? 2 : 3,
        borderRadius: radii.pill,
        backgroundColor: bg,
        borderWidth: border ? 1 : 0,
        borderColor: border,
      }}
    >
      {icon}
      <Text style={{ fontFamily: fonts.displaySemibold, fontSize: fontSizes.xs, color: fg }}>{label}</Text>
    </View>
  );
}

/* ---------------------------------------------------------------- Field -- */
// `error` shows a validation message under the input (in text, not colour
// alone), marks the border, is read with the field when it is focused and is
// announced when it appears.
export function Field({
  label,
  leading,
  trailing,
  error,
  style,
  ...inputProps
}: {
  label?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
} & TextInputProps) {
  const { colors, isDark } = useTheme();
  const [focused, setFocused] = React.useState(false);
  // iOS has no live regions: announce a new message once, queued so that
  // several fields failing together are all heard. Android reads the message
  // through the live region below.
  React.useEffect(() => {
    if (error && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(error, { queue: true });
  }, [error]);
  return (
    <View style={style}>
      {label ? (
        <Txt variant="label" color={colors.fg2} style={{ marginBottom: 6 }}>
          {label}
        </Txt>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[3],
          height: 48,
          paddingHorizontal: 14,
          borderRadius: radii.md,
          // The web field: surface in light mode, surface-2 in dark.
          backgroundColor: isDark ? colors.bgSection : colors.bgCard,
          borderWidth: 1.5,
          // Focus wins so the focused field is always visible; an invalid
          // field keeps the danger border the rest of the time.
          borderColor: focused ? colors.primary : error ? colors.dangerText : colors.border2,
          // NOTE: do NOT toggle `elevation`/shadow on focus here. On Android,
          // changing elevation promotes the view to a hardware layer and
          // recreates the native view — which drops the focus of the child
          // TextInput the instant it gains focus, so the keyboard opens and
          // immediately closes. The border-color change above is safe (it does
          // not recreate the view) and is enough to signal focus.
        }}
      >
        {leading}
        <TextInput
          // The visible label is a sibling Text, so name the input for screen
          // readers too (callers can still pass their own accessibilityLabel).
          accessibilityLabel={label ?? inputProps.placeholder}
          style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.fg1, paddingVertical: 0 }}
          placeholderTextColor={colors.fg4}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...inputProps}
          // Read the current error after the field's name.
          accessibilityHint={error || inputProps.accessibilityHint}
        />
        {trailing}
      </View>
      {/* Mounted even when empty: Android announces changes inside an
          existing live region more reliably than a region that appears. */}
      <View accessibilityLiveRegion="polite">
        {error ? (
          <Txt variant="meta" color={colors.dangerText} style={{ marginTop: 6 }}>
            {error}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------- LogoTile -- */
// Rounded gradient tile with a centered company initial.
export function LogoTile({ initial, grad, size = 40, radius = radii.logo }: { initial: string; grad: [string, string]; size?: number; radius?: number }) {
  const gid = React.useId();
  return (
    <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={grad[0]} />
            <Stop offset="1" stopColor={grad[1]} />
          </LinearGradient>
        </Defs>
        <Rect width={size} height={size} rx={radius} fill={`url(#${gid})`} />
      </Svg>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.displayExtrabold, fontSize: size * 0.42, color: '#fff' }}>{initial}</Text>
      </View>
    </View>
  );
}

// Android can retain the first layout size of a percentage-sized SVG when its
// parent grows after text measurement. Measure the surface and draw in pixels;
// the solid base keeps white-on-hero content readable on the first pass.
export function ResponsiveGradientBackground({ start, end }: { start: string; end: string }) {
  const gid = React.useId();
  const [size, setSize] = React.useState({ width: 0, height: 0 });

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
      }}
      style={[StyleSheet.absoluteFill, { backgroundColor: end }]}
    >
      {size.width > 0 && size.height > 0 ? (
        <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="0.85" y2="1">
              <Stop offset="0" stopColor={start} />
              <Stop offset="1" stopColor={end} />
            </LinearGradient>
          </Defs>
          <Rect width={size.width} height={size.height} fill={`url(#${gid})`} />
        </Svg>
      ) : null}
    </View>
  );
}

/* --------------------------------------------------------------- Avatar -- */
export function Avatar({ initial, size = 38, online, uri }: { initial: string; size?: number; online?: boolean; uri?: string | null }) {
  const { colors, isDark } = useTheme();
  // The web's initials tile: navy in light mode, primary blue in dark.
  const tile = isDark ? palette.brand600 : palette.navy;
  return (
    <View style={{ width: size, height: size }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: radii.logo, backgroundColor: colors.bgSection }} contentFit="cover" transition={120} accessibilityIgnoresInvertColors />
      ) : (
        <LogoTile initial={initial} grad={[tile, tile]} size={size} radius={radii.logo} />
      )}
      {online ? (
        <View
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: 11,
            height: 11,
            borderRadius: 999,
            backgroundColor: colors.success,
            borderWidth: 2,
            borderColor: colors.bgApp,
          }}
        />
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------- Divider --- */
export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return <View style={[{ height: 1, backgroundColor: colors.border3 }, style]} />;
}

/* ----------------------------------------------------------- Pressable --- */
// Re-export for screens that need a raw press target with the standard scale.
export function Press({ children, style, ...rest }: PressableProps & { children?: React.ReactNode }) {
  return (
    <Pressable style={(s) => [typeof style === 'function' ? style(s) : style, s.pressed && { transform: [{ scale: 0.98 }] }]} {...rest}>
      {children as any}
    </Pressable>
  );
}

/* ----------------------------------------------------------- EmptyState -- */
// The web EmptyState in native form: a soft ring-motif art tile (two
// interlocking outlines, like the Match Link mark) with an icon, a one-line
// title, one sentence of help and an optional action.
export function EmptyState({
  icon,
  title,
  description,
  action,
  style,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View style={[{ alignItems: 'center', paddingVertical: spacing[8], paddingHorizontal: spacing[4], gap: spacing[3] }, style]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: 112, height: 80, alignItems: 'center', justifyContent: 'center', marginBottom: spacing[1] }}
      >
        <Svg width={112} height={80} viewBox="0 0 112 80" style={StyleSheet.absoluteFill}>
          <Rect x={6} y={10} width={60} height={60} rx={30} fill={colors.primarySoft} />
          <Rect x={46} y={10} width={60} height={60} rx={30} fill="none" stroke={colors.border2} strokeWidth={1.5} strokeDasharray="4 5" />
        </Svg>
        <View
          style={[
            {
              position: 'absolute',
              left: 20,
              top: 24,
              width: 32,
              height: 32,
              borderRadius: radii.md,
              backgroundColor: colors.bgCard,
              borderWidth: 1,
              borderColor: colors.border1,
              alignItems: 'center',
              justifyContent: 'center',
            },
            shadows.xs,
          ]}
        >
          {icon}
        </View>
      </View>
      <Txt variant="h3" center color={colors.fg1} accessibilityRole="header">
        {title}
      </Txt>
      {description ? (
        <Txt center color={colors.fg3} style={{ maxWidth: 300, fontSize: 14, lineHeight: 21 }}>
          {description}
        </Txt>
      ) : null}
      {action ? <View style={{ marginTop: spacing[2] }}>{action}</View> : null}
    </View>
  );
}

/* ---------------------------------------------------------- TextButton -- */
// A quiet secondary action (Retry, Reset filters) with a 44pt target.
export function TextButton({
  label,
  onPress,
  accessibilityLabel,
  tone = 'primary',
}: {
  label: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: 'primary' | 'neutral';
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        {
          minHeight: touch.min,
          paddingHorizontal: spacing[4],
          borderRadius: radii.md,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: colors.border2,
          backgroundColor: pressed ? colors.bgSection : colors.bgCard,
        },
      ]}
    >
      <Text style={{ fontFamily: fonts.displaySemibold, fontSize: 14, color: tone === 'primary' ? colors.primaryInk : colors.fg2 }}>{label}</Text>
    </Pressable>
  );
}
