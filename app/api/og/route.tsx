import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

// Cap input string lengths so an attacker can't burn Edge image-compute
// by hammering this with megabyte-long querystrings. Combined with the
// immutable Cache-Control below, the same querystring renders once at
// the CDN and then serves the same PNG for a year — a flood of unique
// inputs still costs (one render per unique URL), but each PNG is
// guaranteed to be cached after the first hit.
const MAX_LEN = 120;
function clamp(s: string | null, fallback: string): string {
  if (!s) return fallback;
  return s.length > MAX_LEN ? s.slice(0, MAX_LEN) : s;
}

function imageSafeText(value: string): string {
  return value
    .replace(/₦/g, 'NGN ')
    .replace(/€/g, 'EUR ')
    .replace(/£/g, 'GBP ')
    .replace(/[•·]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Brand artwork, outlined so the card needs no fonts or network requests.
// The Match Link mark uses the exact paths of public/brand/rivetalent-mark.svg
// (viewBox 0 0 59 39); the wordmark ("RiveTalent" + "AI", Plus Jakarta Sans
// Bold) comes from public/brand/rivetalent-logo-on-dark.svg. MARK_IN_LOCKUP
// places the mark exactly where the lockup draws its rings.
const MARK_LEFT = 'M26.906 37.539A19.5 19.5 0 1 1 36.506 29.041A10 10 0 0 1 30.906 24.613A12.5 12.5 0 1 0 21.306 31.869A22 22 0 0 0 26.906 37.539Z';
const MARK_RIGHT = 'M32.094 1.461A19.5 19.5 0 1 1 22.494 9.959A10 10 0 0 1 28.094 14.387A12.5 12.5 0 1 0 37.694 7.131A22 22 0 0 0 32.094 1.461Z';
const WORDMARK = 'M187.2 90.8V16.3H214.9Q222.5 16.3 228.35 19.05Q234.2 21.8 237.5 27.05Q240.8 32.3 240.8 39.8Q240.8 47.5 237.15 52.9Q233.5 58.3 227.3 60.9L244.4 90.8H229L210.7 58.1L219.5 63.3H200.8V90.8ZM200.8 51.3H215.1Q218.8 51.3 221.5 49.85Q224.2 48.4 225.7 45.8Q227.2 43.2 227.2 39.8Q227.2 36.3 225.7 33.75Q224.2 31.2 221.5 29.75Q218.8 28.3 215.1 28.3H200.8ZM250.2 90.8V36.4H263.3V90.8ZM250.2 30.3V16.3H263.3V30.3ZM289.8 90.8 268.4 36.4H282.7L298.2 79.2H292.9L308.5 36.4H322.8L301.4 90.8ZM352.8 92Q344.4 92 338.1 88.2Q331.8 84.4 328.3 77.9Q324.8 71.4 324.8 63.5Q324.8 55.3 328.35 48.95Q331.9 42.6 338.05 38.9Q344.2 35.2 351.8 35.2Q358.2 35.2 363.05 37.3Q367.9 39.4 371.3 43.1Q374.7 46.8 376.5 51.55Q378.3 56.3 378.3 61.8Q378.3 63.2 378.15 64.7Q378 66.2 377.6 67.3H335.6V57.3H370.2L364 62Q364.9 57.4 363.55 53.8Q362.2 50.2 359.15 48.1Q356.1 46 351.8 46Q347.7 46 344.5 48.05Q341.3 50.1 339.65 54.05Q338 58 338.4 63.6Q338 68.6 339.75 72.45Q341.5 76.3 344.95 78.4Q348.4 80.5 352.9 80.5Q357.4 80.5 360.55 78.6Q363.7 76.7 365.5 73.5L376.1 78.7Q374.5 82.6 371.1 85.6Q367.7 88.6 363.05 90.3Q358.4 92 352.8 92ZM400.5 90.8V28.3H381.2V16.3H433.2V28.3H414.2V90.8ZM448.9 92Q443.2 92 439 90.1Q434.8 88.2 432.5 84.65Q430.2 81.1 430.2 76.4Q430.2 71.9 432.2 68.35Q434.2 64.8 438.4 62.4Q442.6 60 449 59L466.8 56.1V66.1L451.5 68.7Q447.6 69.4 445.7 71.2Q443.8 73 443.8 75.9Q443.8 78.7 445.95 80.35Q448.1 82 451.3 82Q455.4 82 458.55 80.25Q461.7 78.5 463.45 75.4Q465.2 72.3 465.2 68.6V54.6Q465.2 51.1 462.45 48.75Q459.7 46.4 455.2 46.4Q451 46.4 447.75 48.65Q444.5 50.9 443 54.6L432.3 49.4Q433.9 45.1 437.35 41.95Q440.8 38.8 445.5 37Q450.2 35.2 455.7 35.2Q462.4 35.2 467.5 37.65Q472.6 40.1 475.45 44.45Q478.3 48.8 478.3 54.6V90.8H465.9V81.5L468.7 81.3Q466.6 84.8 463.7 87.15Q460.8 89.5 457.1 90.75Q453.4 92 448.9 92ZM488.4 90.8V15.1H501.5V90.8ZM537.4 92Q529 92 522.7 88.2Q516.4 84.4 512.9 77.9Q509.4 71.4 509.4 63.5Q509.4 55.3 512.95 48.95Q516.5 42.6 522.65 38.9Q528.8 35.2 536.4 35.2Q542.8 35.2 547.65 37.3Q552.5 39.4 555.9 43.1Q559.3 46.8 561.1 51.55Q562.9 56.3 562.9 61.8Q562.9 63.2 562.75 64.7Q562.6 66.2 562.2 67.3H520.2V57.3H554.8L548.6 62Q549.5 57.4 548.15 53.8Q546.8 50.2 543.75 48.1Q540.7 46 536.4 46Q532.3 46 529.1 48.05Q525.9 50.1 524.25 54.05Q522.6 58 523 63.6Q522.6 68.6 524.35 72.45Q526.1 76.3 529.55 78.4Q533 80.5 537.5 80.5Q542 80.5 545.15 78.6Q548.3 76.7 550.1 73.5L560.7 78.7Q559.1 82.6 555.7 85.6Q552.3 88.6 547.65 90.3Q543 92 537.4 92ZM570.8 90.8V36.4H583.1V47.1L582.1 45.2Q584 40.3 588.35 37.75Q592.7 35.2 598.5 35.2Q604.5 35.2 609.15 37.8Q613.8 40.4 616.4 45.05Q619 49.7 619 55.8V90.8H605.9V58.9Q605.9 55.3 604.5 52.7Q603.1 50.1 600.65 48.65Q598.2 47.2 594.9 47.2Q591.7 47.2 589.2 48.65Q586.7 50.1 585.3 52.7Q583.9 55.3 583.9 58.9V90.8ZM652.9 91.4Q643.7 91.4 638.65 86.35Q633.6 81.3 633.6 72.1V48.1H624.2V36.4H625.2Q629.2 36.4 631.4 34.3Q633.6 32.2 633.6 28.2V24H646.7V36.4H659.2V48.1H646.7V71.4Q646.7 74.1 647.65 76Q648.6 77.9 650.65 78.9Q652.7 79.9 655.9 79.9Q656.6 79.9 657.55 79.8Q658.5 79.7 659.4 79.6V90.8Q658 91 656.2 91.2Q654.4 91.4 652.9 91.4Z';
const WORDMARK_AI = 'M686.4 90.8 712.1 16.3H729.7L755.4 90.8H740.6L735.3 74.8H706.5L701.1 90.8ZM710.4 62.8H731.4L719 25.7H722.8ZM763.7 90.8V16.3H777.3V90.8Z';
const LOCKUP_VIEWBOX = '13.542 9.375 763.758 82.625';
const MARK_IN_LOCKUP = 'translate(13.542 9.375) scale(2.0833333)';

// Fixed brand colours: the share card is always the navy brand surface,
// whatever theme a visitor uses (docs/RIVETALENT_DESIGN_SYSTEM.md, section 3).
const NAVY = '#0F1E38';
const NAVY_DEEP = '#070E1C';
const BLUE = '#2563EB';
const BLUE_INK = '#7DB2FF';
const BLUE_SOFT_INK = '#93C5FD';
const INK_2 = '#B6C2D4';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title   = imageSafeText(clamp(searchParams.get('title'), 'Find Remote Jobs')) || 'Find Remote Jobs';
  const company = imageSafeText(clamp(searchParams.get('company'), ''));
  // Only render US-dollar pay on the card. money labels are '$'-prefixed for
  // USD; non-USD glyphs (₦/€/£) both violate the product's USD-only rule AND
  // lack coverage in the default ImageResponse font (the ₦ badge used to crash
  // the edge renderer), so anything not starting with '$' is dropped.
  const salaryRaw = clamp(searchParams.get('salary'), '');
  const salary  = salaryRaw.startsWith('$') ? salaryRaw : '';
  // Default line carries no job count: counts must come live from the
  // database (design system, section 12). The domain sits in the footer.
  const sub     = imageSafeText(clamp(searchParams.get('subtitle'), 'Remote jobs and career tools for global talent'));

  // Longer titles step down so they stay within three lines.
  const titleSize = title.length > 64 ? 50 : title.length > 34 ? 58 : 68;

  return new ImageResponse(
    (
      <div style={{
        display: 'flex', position: 'relative', overflow: 'hidden',
        width: '100%', height: '100%',
        backgroundColor: NAVY_DEEP,
        backgroundImage: `linear-gradient(135deg, ${NAVY} 0%, #0B1527 55%, ${NAVY_DEEP} 100%)`,
        fontFamily: 'system-ui, sans-serif',
      }}>
        {/* Soft brand glow, top right */}
        <div style={{
          display: 'flex', position: 'absolute', top: -340, right: -300, width: 900, height: 900,
          backgroundImage: 'radial-gradient(circle at center, rgba(37,99,235,0.42) 0%, rgba(37,99,235,0.12) 38%, rgba(37,99,235,0) 68%)',
        }} />

        {/* Ring motif and an oversized mark as a quiet watermark */}
        <svg width="760" height="760" viewBox="0 0 760 760" style={{ position: 'absolute', top: -70, right: -250 }}>
          <circle cx="380" cy="380" r="372" fill="none" stroke="rgba(147,197,253,0.16)" strokeWidth="2" strokeDasharray="3 12" />
          <circle cx="380" cy="380" r="290" fill="none" stroke="rgba(147,197,253,0.10)" strokeWidth="2" />
        </svg>
        <svg width="560" height="370" viewBox="0 0 59 39" style={{ position: 'absolute', top: 130, right: -170, opacity: 0.075 }}>
          <path d={MARK_LEFT} fill="#FFFFFF" />
          <path d={MARK_RIGHT} fill={BLUE} />
        </svg>

        <div style={{
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative',
          width: '100%', height: '100%', padding: '58px 72px 52px',
        }}>
          {/* Logo: mark + wordmark */}
          <svg width="318" height="34" viewBox={LOCKUP_VIEWBOX}>
            <g transform={MARK_IN_LOCKUP}>
              <path d={MARK_LEFT} fill="#FFFFFF" />
              <path d={MARK_RIGHT} fill={BLUE} />
            </g>
            <path d={WORDMARK} fill="#FFFFFF" />
            <path d={WORDMARK_AI} fill={BLUE} />
          </svg>

          {/* Main content */}
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 860 }}>
            {company ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20, color: BLUE_SOFT_INK, fontSize: 24 }}>
                <div style={{ display: 'flex', width: 10, height: 10, borderRadius: 999, backgroundColor: BLUE }} />
                <div style={{ display: 'flex' }}>{company}</div>
              </div>
            ) : null}
            <div style={{
              display: 'flex', color: '#FFFFFF', fontSize: titleSize,
              lineHeight: 1.08, letterSpacing: titleSize >= 60 ? '-2px' : '-1.5px',
            }}>
              {title}
            </div>
            {/* Pay is the only chip: the route has no location input, so the card
                makes no claim about where a role can be done. */}
            {salary ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 32 }}>
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '11px 22px 11px 18px',
                  borderRadius: 999, backgroundColor: BLUE, color: '#FFFFFF', fontSize: 21,
                }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="12" x="2" y="6" rx="2" />
                    <circle cx="12" cy="12" r="2" />
                    <path d="M6 12h.01M18 12h.01" />
                  </svg>
                  <div style={{ display: 'flex' }}>{`Salary ${salary}`}</div>
                </div>
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 40,
            paddingTop: 24, borderTop: '1px solid rgba(255,255,255,0.12)', fontSize: 21,
          }}>
            <div style={{ display: 'flex', color: INK_2 }}>{sub}</div>
            <div style={{ display: 'flex', flexShrink: 0, color: BLUE_INK }}>rivetalent.com</div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      // Immutable + long max-age — same querystring → same PNG forever.
      // Each unique (title, company, salary, subtitle) combination is
      // rendered once at the CDN and reused. Without this header every
      // crawler hit re-rendered.
      headers: {
        'Cache-Control': 'public, no-transform, max-age=3600, s-maxage=3600',
      },
    }
  );
}
