// src/theme/tokens.ts
// RiveTalent AI design tokens for the native app. They mirror the web tokens
// (app/globals.css + tailwind.config.js, documented in
// docs/RIVETALENT_DESIGN_SYSTEM.md section 3) so both apps share one palette,
// one radius scale and one type rhythm. Keep the two in sync.
//
// Fonts differ on purpose: the web uses Plus Jakarta Sans; the app keeps Sora
// (display) and DM Sans (body), which already ship with the binary.

// ---------------------------------------------------------------------------
// Brand palette (fixed values, the same in light and dark)
// ---------------------------------------------------------------------------
export const palette = {
  brand50: '#eff6ff', // Mist
  brand100: '#dbeafe',
  brand200: '#bfdbfe',
  brand300: '#93c5fd',
  brand400: '#60a5fa',
  brand500: '#3b82f6',
  brand600: '#2563eb', // Primary blue: actions, links, focus
  brand700: '#1d4ed8', // primary hover / primary text on light
  brand800: '#1a3a7a',
  brand900: '#0f1e38', // Navy: brand ink and dark hero surfaces
  brand950: '#070f1f',

  navy: '#0f1e38',
  navyDeep: '#070e1c',
  navyRaised: '#14223b', // a raised tile on a navy hero
  mist: '#eff6ff',

  // The AI spark: cyan, for AI features only (CV review, interview prep).
  // The old orange accent is retired; these keys now carry the cyan so any
  // import of palette.accent* stays valid. Use accentDark for text on light.
  accent: '#06b6d4',
  accentLight: '#67e8f9',
  accentDark: '#0e7490',

  white: '#ffffff',
  black: '#000000',
} as const;

// ---------------------------------------------------------------------------
// Semantic colours, light and dark. Resolve them with useTheme().
//
// Fill vs ink: `brand` / `primary` is the blue used for fills (buttons, active
// dots, switch tracks, selected borders). Blue TEXT and icons use
// `brandStrong` / `primaryInk`, which lightens in dark mode so it stays
// readable on navy surfaces. The same split applies to danger (fill) vs
// dangerText, and success (fill/graphic) vs successText.
// ---------------------------------------------------------------------------
export const lightColors = {
  // Surfaces
  bgApp: '#f6f8fc', // canvas
  bgSection: '#f1f5fa', // surface-2: insets, tracks, neutral tiles
  bgCard: '#ffffff', // surface: cards, sheets
  surface3: '#e8eef6', // pressed / hover tint

  // Lines
  border1: '#e2e8f0', // line: card borders, hairlines
  border2: '#cbd5e1', // line-strong: inputs, chips, dividers
  border3: '#e8eef6', // soft divider inside a card

  // Ink (text). fg4 is the lowest tier still used for text (meta);
  // fg5 is for disabled, placeholder-like decoration and chevrons.
  fg1: '#0f1e38', // ink
  fg2: '#435064', // ink-2
  fg3: '#5b687c', // ink-3
  fg4: '#5F6C84', // ink-4
  fg5: '#9aa6b8', // ink-5

  // Brand. `as string` widens the palette literals so darkColors can hold
  // different values and still match `typeof lightColors`.
  brand: palette.brand600 as string, // primary fill
  brandStrong: palette.brand700 as string, // primary ink (text, icons)
  // Retired orange. Kept as a key for compatibility; it now resolves to the
  // primary blue. Do not use it for new code: use brand / primary.
  accent: palette.brand600 as string,

  primary: palette.brand600 as string,
  primaryInk: palette.brand700 as string,
  primarySoft: palette.mist as string, // Mist
  primarySoftInk: '#1e40af',

  // AI (cyan): only for AI features. `ai` is for graphics, aiInk for text.
  ai: palette.accent as string,
  aiInk: palette.accentDark as string,
  aiSoft: '#ecfeff',
  aiBorder: '#a5f3fc',

  // Inverse: the "solid" surface, like the web's navy badge and chip.active
  // (navy with white text in light mode, white with navy text in dark mode).
  inverse: palette.navy as string,
  onInverse: '#ffffff',

  // Status. Always pair a status colour with a word or an icon.
  success: '#16a34a',
  successText: '#15803d',
  successBg: '#ecfdf3',
  successBorder: '#bbf7d0',
  warning: '#f59e0b',
  warnText: '#b45309',
  warnBg: '#fffbeb',
  warnBorder: '#fde68a',
  infoText: '#1e40af', // primary-soft-ink
  infoBg: palette.mist as string, // primary-soft
  infoBorder: palette.brand100 as string,
  danger: '#dc2626', // fill
  dangerText: '#b91c1c',
  dangerBg: '#fef2f2',
  dangerBorder: '#fecaca',

  // App chrome
  tabBar: '#ffffff',
  rail: palette.navy as string,
  overlay: 'rgba(7,14,28,0.5)',
  // Intentionally NOT `as const`: values stay `string` so darkColors (other
  // hexes) structurally matches `typeof lightColors`.
};

export const darkColors: typeof lightColors = {
  bgApp: '#070e1c',
  bgSection: '#14223b',
  bgCard: '#0f1b30',
  surface3: '#192a46',

  border1: '#1e3150',
  border2: '#2a4066',
  border3: '#192a46',

  fg1: '#eef2f7',
  fg2: '#b6c2d4',
  fg3: '#94a2b8',
  fg4: '#8090a7',
  fg5: '#5d6b82',

  brand: palette.brand600,
  brandStrong: '#7db2ff',
  accent: palette.brand600,

  primary: palette.brand600,
  primaryInk: '#7db2ff',
  primarySoft: '#13254a',
  primarySoftInk: '#93c5fd',

  ai: palette.accent,
  aiInk: palette.accentLight,
  aiSoft: '#092838',
  aiBorder: '#0e4a5c',

  inverse: '#ffffff',
  onInverse: palette.navy,

  success: '#16a34a',
  successText: '#4ade80',
  successBg: '#0a2c1e',
  successBorder: '#14532d',
  warning: '#f59e0b',
  warnText: '#fbbf24',
  warnBg: '#32240a',
  warnBorder: '#713f12',
  infoText: '#93c5fd',
  infoBg: '#13254a',
  infoBorder: '#1d3a70',
  danger: '#dc2626',
  dangerText: '#fc8181',
  dangerBg: '#361218',
  dangerBorder: '#7f1d1d',

  tabBar: '#0f1b30',
  rail: palette.navyDeep,
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export type Colors = typeof lightColors;

// ---------------------------------------------------------------------------
// Type. Font families come from @expo-google-fonts (loaded in the root
// layout). In React Native each weight is its own family name, so semantic
// roles map to family strings rather than fontWeight.
// ---------------------------------------------------------------------------
export const fonts = {
  // Sora (display): headings, buttons, labels, numbers, nav labels
  displayRegular: 'Sora_400Regular',
  displayMedium: 'Sora_500Medium',
  displaySemibold: 'Sora_600SemiBold',
  displayBold: 'Sora_700Bold',
  displayExtrabold: 'Sora_800ExtraBold',
  // DM Sans (body): paragraphs, descriptions, field text, meta
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodyBold: 'DMSans_700Bold',
} as const;

// The web scale: page title 26, card title 18, body 15-16, meta 13,
// eyebrow 12 (bold, uppercase, 0.14em tracking).
export const fontSizes = {
  '2xs': 11,
  xs: 12, // eyebrow, badges
  meta: 13, // meta lines, captions
  sm: 14,
  body: 15, // body copy
  base: 16,
  md: 18, // card titles
  lg: 21,
  xl: 26, // page titles
  '2xl': 31,
  '3xl': 39,
  '4xl': 50,
  '5xl': 64,
} as const;

export const lineHeights = {
  tight: 1.05,
  snug: 1.15,
  normal: 1.5,
  relaxed: 1.6,
  loose: 1.75,
} as const;

// RN letterSpacing is in px, so em values are pre-multiplied for their size.
export const tracking = {
  tight: -0.5, // about -0.02em on display sizes
  normal: 0,
  wide: 0.6, // badges
  wider: 1.0, // small uppercase labels
  eyebrow: 1.7, // 0.14em at 12px
} as const;

// ---------------------------------------------------------------------------
// Spacing (4px base), radii, layout
// ---------------------------------------------------------------------------
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
  screenX: 20, // most views (web mobile gutter is 20px)
  authX: 24, // auth view side padding
} as const;

// Web radii: sm 6, md 10 (buttons, inputs), lg 16 (cards), xl 24 (feature
// cards, sheets), 2xl 32, full for pills. The named roles below map onto it.
export const radii = {
  xs: 4,
  sm: 6,
  md: 10, // buttons, inputs
  logo: 12, // logo and icon tiles
  field: 10, // fields, compact controls (same as md)
  row: 12, // list rows and small cards inside a card
  lg: 16, // cards
  card: 16, // job cards (same as lg)
  promo: 24, // feature cards (same as xl)
  xl: 24, // sheets, dialogs
  '2xl': 32,
  pill: 9999,
} as const;

// Minimum touch target (iOS 44pt, Material 48dp; the web uses 44px).
export const touch = {
  min: 44,
} as const;

export const layout = {
  headerHeight: 68,
  bottomNavHeight: 68,
  containerMax: 1440,
} as const;

export const motion = {
  fast: 150,
  normal: 200,
  slow: 300,
  // Spring used for the toast and sheets; settles without a visible bounce.
  spring: { damping: 18, stiffness: 200, mass: 0.8 },
} as const;

// ---------------------------------------------------------------------------
// Shadows: RN shadow descriptors (iOS shadow* + Android elevation), a soft
// navy-tinted scale like the web's xs / card / raised / float. In dark mode
// borders do most of the work.
// ---------------------------------------------------------------------------
type Shadow = {
  shadowColor: string;
  shadowOffset: { width: number; height: number };
  shadowOpacity: number;
  shadowRadius: number;
  elevation: number;
};

const primaryShadow: Shadow = {
  shadowColor: palette.brand600,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.22,
  shadowRadius: 10,
  elevation: 3,
};

export const shadows = {
  xs: {
    shadowColor: palette.navy,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  } as Shadow,
  card: {
    shadowColor: palette.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  } as Shadow,
  raised: {
    shadowColor: palette.navy,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  } as Shadow,
  float: {
    shadowColor: palette.navy,
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.2,
    shadowRadius: 32,
    elevation: 12,
  } as Shadow,
  field: {
    shadowColor: palette.navy,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  } as Shadow,
  primary: primaryShadow,
  // The orange glow is retired; `accent` is kept as an alias of primary.
  accent: primaryShadow,
} as const;
