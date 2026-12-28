// src/components/BrandMark.tsx — the RiveTalent AI Match Link mark, wordmark
// and app-icon tile. The ring paths are copied verbatim from
// assets/images/brand-mark.svg: two interlocking rings, the left one navy
// (white on dark surfaces) and the right one always Blue #2563EB.
//
// The wordmark is never set as live text: the design system sets it in Plus
// Jakarta Sans Bold and forbids any other font, so it is drawn from the
// outlined paths of the web logo (public/brand/rivetalent-logo.svg and
// rivetalent-logo-on-dark.svg, the same paths as components/brand/Logo.tsx).
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { palette, useTheme } from '@/theme';

// From assets/images/brand-mark.svg (1024 x 1024 artboard).
export const MARK_LEFT_PATH =
  'M482.964 713.936A218.294 218.294 0 1 1 590.432 618.811A111.946 111.946 0 0 1 527.742 569.243A139.932 139.932 0 1 0 420.274 650.464A246.281 246.281 0 0 0 482.964 713.936Z';
export const MARK_RIGHT_PATH =
  'M541.036 310.064A218.294 218.294 0 1 1 433.568 405.189A111.946 111.946 0 0 1 496.258 454.757A139.932 139.932 0 1 0 603.726 373.536A246.281 246.281 0 0 0 541.036 310.064Z';

// The rings' own bounds inside that artboard (59:39, the web mark's ratio),
// so the mark can be drawn without its tile.
export const MARK_VIEWBOX = '181.76 293.7 660.48 436.6';
export const MARK_ASPECT = 660.48 / 436.6;

// The full horizontal logo, verbatim from public/brand/rivetalent-logo.svg:
// the mark, "RiveTalent" (navy, white on dark) and "AI" (always Blue).
export const LOGO_VIEWBOX = '13.542 9.375 763.758 82.625';
export const LOGO_ASPECT = 763.758 / 82.625;
const LOGO_LEFT_PATH =
  'M69.596 87.581A40.625 40.625 0 1 1 89.596 69.878A20.833 20.833 0 0 1 77.93 60.653A26.042 26.042 0 1 0 57.93 75.768A45.833 45.833 0 0 0 69.596 87.581Z';
const LOGO_RIGHT_PATH =
  'M80.404 12.419A40.625 40.625 0 1 1 60.404 30.122A20.833 20.833 0 0 1 72.07 39.347A26.042 26.042 0 1 0 92.07 24.232A45.833 45.833 0 0 0 80.404 12.419Z';
const LOGO_WORD_PATH =
  'M187.2 90.8V16.3H214.9Q222.5 16.3 228.35 19.05Q234.2 21.8 237.5 27.05Q240.8 32.3 240.8 39.8Q240.8 47.5 237.15 52.9Q233.5 58.3 227.3 60.9L244.4 90.8H229L210.7 58.1L219.5 63.3H200.8V90.8ZM200.8 51.3H215.1Q218.8 51.3 221.5 49.85Q224.2 48.4 225.7 45.8Q227.2 43.2 227.2 39.8Q227.2 36.3 225.7 33.75Q224.2 31.2 221.5 29.75Q218.8 28.3 215.1 28.3H200.8ZM250.2 90.8V36.4H263.3V90.8ZM250.2 30.3V16.3H263.3V30.3ZM289.8 90.8 268.4 36.4H282.7L298.2 79.2H292.9L308.5 36.4H322.8L301.4 90.8ZM352.8 92Q344.4 92 338.1 88.2Q331.8 84.4 328.3 77.9Q324.8 71.4 324.8 63.5Q324.8 55.3 328.35 48.95Q331.9 42.6 338.05 38.9Q344.2 35.2 351.8 35.2Q358.2 35.2 363.05 37.3Q367.9 39.4 371.3 43.1Q374.7 46.8 376.5 51.55Q378.3 56.3 378.3 61.8Q378.3 63.2 378.15 64.7Q378 66.2 377.6 67.3H335.6V57.3H370.2L364 62Q364.9 57.4 363.55 53.8Q362.2 50.2 359.15 48.1Q356.1 46 351.8 46Q347.7 46 344.5 48.05Q341.3 50.1 339.65 54.05Q338 58 338.4 63.6Q338 68.6 339.75 72.45Q341.5 76.3 344.95 78.4Q348.4 80.5 352.9 80.5Q357.4 80.5 360.55 78.6Q363.7 76.7 365.5 73.5L376.1 78.7Q374.5 82.6 371.1 85.6Q367.7 88.6 363.05 90.3Q358.4 92 352.8 92ZM400.5 90.8V28.3H381.2V16.3H433.2V28.3H414.2V90.8ZM448.9 92Q443.2 92 439 90.1Q434.8 88.2 432.5 84.65Q430.2 81.1 430.2 76.4Q430.2 71.9 432.2 68.35Q434.2 64.8 438.4 62.4Q442.6 60 449 59L466.8 56.1V66.1L451.5 68.7Q447.6 69.4 445.7 71.2Q443.8 73 443.8 75.9Q443.8 78.7 445.95 80.35Q448.1 82 451.3 82Q455.4 82 458.55 80.25Q461.7 78.5 463.45 75.4Q465.2 72.3 465.2 68.6V54.6Q465.2 51.1 462.45 48.75Q459.7 46.4 455.2 46.4Q451 46.4 447.75 48.65Q444.5 50.9 443 54.6L432.3 49.4Q433.9 45.1 437.35 41.95Q440.8 38.8 445.5 37Q450.2 35.2 455.7 35.2Q462.4 35.2 467.5 37.65Q472.6 40.1 475.45 44.45Q478.3 48.8 478.3 54.6V90.8H465.9V81.5L468.7 81.3Q466.6 84.8 463.7 87.15Q460.8 89.5 457.1 90.75Q453.4 92 448.9 92ZM488.4 90.8V15.1H501.5V90.8ZM537.4 92Q529 92 522.7 88.2Q516.4 84.4 512.9 77.9Q509.4 71.4 509.4 63.5Q509.4 55.3 512.95 48.95Q516.5 42.6 522.65 38.9Q528.8 35.2 536.4 35.2Q542.8 35.2 547.65 37.3Q552.5 39.4 555.9 43.1Q559.3 46.8 561.1 51.55Q562.9 56.3 562.9 61.8Q562.9 63.2 562.75 64.7Q562.6 66.2 562.2 67.3H520.2V57.3H554.8L548.6 62Q549.5 57.4 548.15 53.8Q546.8 50.2 543.75 48.1Q540.7 46 536.4 46Q532.3 46 529.1 48.05Q525.9 50.1 524.25 54.05Q522.6 58 523 63.6Q522.6 68.6 524.35 72.45Q526.1 76.3 529.55 78.4Q533 80.5 537.5 80.5Q542 80.5 545.15 78.6Q548.3 76.7 550.1 73.5L560.7 78.7Q559.1 82.6 555.7 85.6Q552.3 88.6 547.65 90.3Q543 92 537.4 92ZM570.8 90.8V36.4H583.1V47.1L582.1 45.2Q584 40.3 588.35 37.75Q592.7 35.2 598.5 35.2Q604.5 35.2 609.15 37.8Q613.8 40.4 616.4 45.05Q619 49.7 619 55.8V90.8H605.9V58.9Q605.9 55.3 604.5 52.7Q603.1 50.1 600.65 48.65Q598.2 47.2 594.9 47.2Q591.7 47.2 589.2 48.65Q586.7 50.1 585.3 52.7Q583.9 55.3 583.9 58.9V90.8ZM652.9 91.4Q643.7 91.4 638.65 86.35Q633.6 81.3 633.6 72.1V48.1H624.2V36.4H625.2Q629.2 36.4 631.4 34.3Q633.6 32.2 633.6 28.2V24H646.7V36.4H659.2V48.1H646.7V71.4Q646.7 74.1 647.65 76Q648.6 77.9 650.65 78.9Q652.7 79.9 655.9 79.9Q656.6 79.9 657.55 79.8Q658.5 79.7 659.4 79.6V90.8Q658 91 656.2 91.2Q654.4 91.4 652.9 91.4Z';
const LOGO_AI_PATH = 'M686.4 90.8 712.1 16.3H729.7L755.4 90.8H740.6L735.3 74.8H706.5L701.1 90.8ZM710.4 62.8H731.4L719 25.7H722.8ZM763.7 90.8V16.3H777.3V90.8Z';
// The word on its own ("RiveTalent AI" without the mark): its glyph bounds.
const WORDMARK_VIEWBOX = '187.2 15.1 590.1 76.9';
const WORDMARK_ASPECT = 590.1 / 76.9;

/**
 * auto: navy left ring on light surfaces, white on dark (follows the theme).
 * onLight / onDark: fixed, for surfaces that do not change with the theme
 * (onDark is for the navy heroes). mono: both rings in `color`.
 */
export type MarkTone = 'auto' | 'onLight' | 'onDark' | 'mono';

function useRingColors(tone: MarkTone, color?: string) {
  const { isDark } = useTheme();
  if (tone === 'mono') {
    const c = color ?? (isDark ? palette.white : palette.navy);
    return { left: c, right: c };
  }
  const darkSurface = tone === 'onDark' || (tone === 'auto' && isDark);
  return { left: darkSurface ? palette.white : palette.navy, right: palette.brand600 };
}

/** Hidden from screen readers unless a label is given. */
function a11y(label?: string) {
  return label
    ? ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: label } as const)
    : ({ accessible: false, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const);
}

/** One ring on its own, for the loader's alternating pulse. */
export function MarkRing({ side, width, color }: { side: 'left' | 'right'; width: number; color: string }) {
  return (
    <Svg width={width} height={width / MARK_ASPECT} viewBox={MARK_VIEWBOX}>
      <Path d={side === 'left' ? MARK_LEFT_PATH : MARK_RIGHT_PATH} fill={color} />
    </Svg>
  );
}

/** The Match Link mark on its own. `height` sets the size; width follows. */
export function LogoMark({
  height = 24,
  tone = 'auto',
  color,
  accessibilityLabel,
  style,
}: {
  height?: number;
  tone?: MarkTone;
  color?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const ring = useRingColors(tone, color);
  return (
    <View style={style} {...a11y(accessibilityLabel)}>
      <Svg width={height * MARK_ASPECT} height={height} viewBox={MARK_VIEWBOX}>
        <Path d={MARK_LEFT_PATH} fill={ring.left} />
        <Path d={MARK_RIGHT_PATH} fill={ring.right} />
      </Svg>
    </View>
  );
}

/** The app icon: the mark on a navy tile, exactly as brand-mark.svg draws it. */
export function AppIconMark({
  size = 56,
  accessibilityLabel,
  style,
}: {
  size?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style} {...a11y(accessibilityLabel)}>
      <Svg width={size} height={size} viewBox="0 0 1024 1024">
        <Rect width={1024} height={1024} rx={224} fill={palette.navy} />
        <Path d={MARK_LEFT_PATH} fill={palette.white} />
        <Path d={MARK_RIGHT_PATH} fill={palette.brand600} />
      </Svg>
    </View>
  );
}

function useLogoColors(tone: Exclude<MarkTone, 'mono'>) {
  const { isDark } = useTheme();
  const darkSurface = tone === 'onDark' || (tone === 'auto' && isDark);
  return { ink: darkSurface ? palette.white : palette.navy, blue: palette.brand600 };
}

/**
 * "RiveTalent AI" on its own: "RiveTalent" in ink (white on dark), "AI"
 * always Blue. Outlined paths, so it is always the brand font. `height` is
 * the height of the lettering; width follows.
 */
export function Wordmark({
  height = 18,
  tone = 'auto',
  accessibilityLabel = 'RiveTalent AI',
  style,
}: {
  height?: number;
  tone?: Exclude<MarkTone, 'mono'>;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useLogoColors(tone);
  return (
    <View style={style} {...a11y(accessibilityLabel)}>
      <Svg width={height * WORDMARK_ASPECT} height={height} viewBox={WORDMARK_VIEWBOX}>
        <Path d={LOGO_WORD_PATH} fill={c.ink} />
        <Path d={LOGO_AI_PATH} fill={c.blue} />
      </Svg>
    </View>
  );
}

/**
 * Mark + wordmark: the full horizontal logo, exactly as the web draws it.
 * `size` keeps the lockup's existing scale: the logo is drawn
 * round(size × 1.15) tall, as the mark was, but never below the 22pt minimum
 * logo height (design system section 2). So 20 → 23pt (about the web's 24px
 * auth logo) and 17 → 22pt (the web header's size). Read by screen readers as
 * one "RiveTalent AI" image.
 */
export function BrandLockup({
  size = 18,
  tone = 'auto',
  style,
}: {
  size?: number;
  tone?: Exclude<MarkTone, 'mono'>;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useLogoColors(tone);
  const height = Math.max(22, Math.round(size * 1.15));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="RiveTalent AI" style={style}>
      <Svg width={height * LOGO_ASPECT} height={height} viewBox={LOGO_VIEWBOX}>
        <Path d={LOGO_LEFT_PATH} fill={c.ink} />
        <Path d={LOGO_RIGHT_PATH} fill={c.blue} />
        <Path d={LOGO_WORD_PATH} fill={c.ink} />
        <Path d={LOGO_AI_PATH} fill={c.blue} />
      </Svg>
    </View>
  );
}
