// RiveTalent AI logo: "Match Link", two interlocked rings (talent and
// opportunity, joined) beside a Plus Jakarta Sans Bold wordmark. The paths are
// the approved master artwork (public/brand/*.svg), outlined so the logo
// renders identically everywhere, with real cut-outs where one ring passes over
// the other, so it works on any background.
//
// tone:
//   auto  navy parts follow the theme (navy in light mode, white in dark)
//   light for light surfaces whatever the theme (navy + blue)
//   dark  for dark or photo surfaces whatever the theme (white + blue)
//   mono  single colour, inherits currentColor
//
// The logo moves wherever it is drawn: every few seconds the two links part,
// turn once and lock again (.rt-turn-* in app/globals.css).
import { cn } from '@/lib/utils';

export type LogoTone = 'auto' | 'light' | 'dark' | 'mono';

const MARK_VIEWBOX = '0 0 59 39';
const MARK_LEFT = 'M26.906 37.539A19.5 19.5 0 1 1 36.506 29.041A10 10 0 0 1 30.906 24.613A12.5 12.5 0 1 0 21.306 31.869A22 22 0 0 0 26.906 37.539Z';
const MARK_RIGHT = 'M32.094 1.461A19.5 19.5 0 1 1 22.494 9.959A10 10 0 0 1 28.094 14.387A12.5 12.5 0 1 0 37.694 7.131A22 22 0 0 0 32.094 1.461Z';

const LOGO_VIEWBOX = '13.542 9.375 763.758 82.625';
const LOGO_LEFT = 'M69.596 87.581A40.625 40.625 0 1 1 89.596 69.878A20.833 20.833 0 0 1 77.93 60.653A26.042 26.042 0 1 0 57.93 75.768A45.833 45.833 0 0 0 69.596 87.581Z';
const LOGO_RIGHT = 'M80.404 12.419A40.625 40.625 0 1 1 60.404 30.122A20.833 20.833 0 0 1 72.07 39.347A26.042 26.042 0 1 0 92.07 24.232A45.833 45.833 0 0 0 80.404 12.419Z';
const LOGO_WORD = 'M187.2 90.8V16.3H214.9Q222.5 16.3 228.35 19.05Q234.2 21.8 237.5 27.05Q240.8 32.3 240.8 39.8Q240.8 47.5 237.15 52.9Q233.5 58.3 227.3 60.9L244.4 90.8H229L210.7 58.1L219.5 63.3H200.8V90.8ZM200.8 51.3H215.1Q218.8 51.3 221.5 49.85Q224.2 48.4 225.7 45.8Q227.2 43.2 227.2 39.8Q227.2 36.3 225.7 33.75Q224.2 31.2 221.5 29.75Q218.8 28.3 215.1 28.3H200.8ZM250.2 90.8V36.4H263.3V90.8ZM250.2 30.3V16.3H263.3V30.3ZM289.8 90.8 268.4 36.4H282.7L298.2 79.2H292.9L308.5 36.4H322.8L301.4 90.8ZM352.8 92Q344.4 92 338.1 88.2Q331.8 84.4 328.3 77.9Q324.8 71.4 324.8 63.5Q324.8 55.3 328.35 48.95Q331.9 42.6 338.05 38.9Q344.2 35.2 351.8 35.2Q358.2 35.2 363.05 37.3Q367.9 39.4 371.3 43.1Q374.7 46.8 376.5 51.55Q378.3 56.3 378.3 61.8Q378.3 63.2 378.15 64.7Q378 66.2 377.6 67.3H335.6V57.3H370.2L364 62Q364.9 57.4 363.55 53.8Q362.2 50.2 359.15 48.1Q356.1 46 351.8 46Q347.7 46 344.5 48.05Q341.3 50.1 339.65 54.05Q338 58 338.4 63.6Q338 68.6 339.75 72.45Q341.5 76.3 344.95 78.4Q348.4 80.5 352.9 80.5Q357.4 80.5 360.55 78.6Q363.7 76.7 365.5 73.5L376.1 78.7Q374.5 82.6 371.1 85.6Q367.7 88.6 363.05 90.3Q358.4 92 352.8 92ZM400.5 90.8V28.3H381.2V16.3H433.2V28.3H414.2V90.8ZM448.9 92Q443.2 92 439 90.1Q434.8 88.2 432.5 84.65Q430.2 81.1 430.2 76.4Q430.2 71.9 432.2 68.35Q434.2 64.8 438.4 62.4Q442.6 60 449 59L466.8 56.1V66.1L451.5 68.7Q447.6 69.4 445.7 71.2Q443.8 73 443.8 75.9Q443.8 78.7 445.95 80.35Q448.1 82 451.3 82Q455.4 82 458.55 80.25Q461.7 78.5 463.45 75.4Q465.2 72.3 465.2 68.6V54.6Q465.2 51.1 462.45 48.75Q459.7 46.4 455.2 46.4Q451 46.4 447.75 48.65Q444.5 50.9 443 54.6L432.3 49.4Q433.9 45.1 437.35 41.95Q440.8 38.8 445.5 37Q450.2 35.2 455.7 35.2Q462.4 35.2 467.5 37.65Q472.6 40.1 475.45 44.45Q478.3 48.8 478.3 54.6V90.8H465.9V81.5L468.7 81.3Q466.6 84.8 463.7 87.15Q460.8 89.5 457.1 90.75Q453.4 92 448.9 92ZM488.4 90.8V15.1H501.5V90.8ZM537.4 92Q529 92 522.7 88.2Q516.4 84.4 512.9 77.9Q509.4 71.4 509.4 63.5Q509.4 55.3 512.95 48.95Q516.5 42.6 522.65 38.9Q528.8 35.2 536.4 35.2Q542.8 35.2 547.65 37.3Q552.5 39.4 555.9 43.1Q559.3 46.8 561.1 51.55Q562.9 56.3 562.9 61.8Q562.9 63.2 562.75 64.7Q562.6 66.2 562.2 67.3H520.2V57.3H554.8L548.6 62Q549.5 57.4 548.15 53.8Q546.8 50.2 543.75 48.1Q540.7 46 536.4 46Q532.3 46 529.1 48.05Q525.9 50.1 524.25 54.05Q522.6 58 523 63.6Q522.6 68.6 524.35 72.45Q526.1 76.3 529.55 78.4Q533 80.5 537.5 80.5Q542 80.5 545.15 78.6Q548.3 76.7 550.1 73.5L560.7 78.7Q559.1 82.6 555.7 85.6Q552.3 88.6 547.65 90.3Q543 92 537.4 92ZM570.8 90.8V36.4H583.1V47.1L582.1 45.2Q584 40.3 588.35 37.75Q592.7 35.2 598.5 35.2Q604.5 35.2 609.15 37.8Q613.8 40.4 616.4 45.05Q619 49.7 619 55.8V90.8H605.9V58.9Q605.9 55.3 604.5 52.7Q603.1 50.1 600.65 48.65Q598.2 47.2 594.9 47.2Q591.7 47.2 589.2 48.65Q586.7 50.1 585.3 52.7Q583.9 55.3 583.9 58.9V90.8ZM652.9 91.4Q643.7 91.4 638.65 86.35Q633.6 81.3 633.6 72.1V48.1H624.2V36.4H625.2Q629.2 36.4 631.4 34.3Q633.6 32.2 633.6 28.2V24H646.7V36.4H659.2V48.1H646.7V71.4Q646.7 74.1 647.65 76Q648.6 77.9 650.65 78.9Q652.7 79.9 655.9 79.9Q656.6 79.9 657.55 79.8Q658.5 79.7 659.4 79.6V90.8Q658 91 656.2 91.2Q654.4 91.4 652.9 91.4Z';
const LOGO_AI = 'M686.4 90.8 712.1 16.3H729.7L755.4 90.8H740.6L735.3 74.8H706.5L701.1 90.8ZM710.4 62.8H731.4L719 25.7H722.8ZM763.7 90.8V16.3H777.3V90.8Z';

function fills(tone: LogoTone) {
  switch (tone) {
    case 'light': return { navy: 'fill-navy', blue: 'fill-brand-600' };
    case 'dark': return { navy: 'fill-white', blue: 'fill-brand-600' };
    case 'mono': return { navy: 'fill-current', blue: 'fill-current' };
    default: return { navy: 'fill-navy dark:fill-white', blue: 'fill-brand-600' };
  }
}

type SvgProps = {
  className?: string;
  tone?: LogoTone;
  /** Accessible name. Pass an empty string when a visible label sits next to it. */
  title?: string;
};

/** The two-ring symbol on its own (59:39). Size it with a height class. */
export function LogoMark({ className, tone = 'auto', title = 'RiveTalent AI', still }: SvgProps & {
  /** Keeps the links locked, where the mark already moves as a whole. */
  still?: boolean;
}) {
  const f = fills(tone);
  return (
    <svg
      viewBox={MARK_VIEWBOX}
      className={cn('h-6 w-auto shrink-0 overflow-visible', className)}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={MARK_LEFT} className={cn(f.navy, !still && 'rt-turn-left')} />
      <path d={MARK_RIGHT} className={cn(f.blue, !still && 'rt-turn-right')} />
    </svg>
  );
}

/** Full lockup: mark + "RiveTalent AI" wordmark. Size it with a height class. */
export function Logo({ className, tone = 'auto', title = 'RiveTalent AI' }: SvgProps) {
  const f = fills(tone);
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      className={cn('h-6 w-auto shrink-0 overflow-visible', className)}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={LOGO_LEFT} className={cn(f.navy, 'rt-turn-left')} />
      <path d={LOGO_RIGHT} className={cn(f.blue, 'rt-turn-right')} />
      <path d={LOGO_WORD} className={f.navy} />
      <path d={LOGO_AI} className={f.blue} />
    </svg>
  );
}

/** App-icon tile: white and blue rings on a navy square (rounded by default). */
export function AppIcon({ className, rounded = true, title = '' }: { className?: string; rounded?: boolean; title?: string }) {
  return (
    <span
      className={cn('inline-grid h-9 w-9 shrink-0 place-items-center bg-navy', rounded && 'rounded-[22%]', className)}
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <LogoMark tone="dark" title="" className="h-auto w-[64%]" />
    </span>
  );
}
