/** @type {import('tailwindcss').Config} */

// RiveTalent AI design tokens. The values live as CSS variables in
// app/globals.css (light under :root, dark under .dark), stored as bare
// "R G B" channels so every colour below still takes Tailwind's opacity
// modifier (bg-surface/80, text-ink/60 ...). See docs/RIVETALENT_DESIGN_SYSTEM.md.
const v = (name) => `rgb(var(${name}) / <alpha-value>)`;

// One cool, navy-tinted neutral scale. The app's ~2,000 existing stone-*
// and slate-* utilities resolve to it, so legacy screens pick up the new
// palette (and the fixed mid-tone contrast) without a class-by-class rewrite.
// Steps 400-600 are theme-aware: lighter under .dark so `dark:text-stone-500`
// style meta text clears AA on the navy surfaces.
const neutral = {
  50: v('--n-50'),
  100: v('--n-100'),
  200: v('--n-200'),
  300: v('--n-300'),
  400: v('--n-400'),
  500: v('--n-500'),
  600: v('--n-600'),
  700: v('--n-700'),
  800: v('--n-800'),
  900: v('--n-900'),
  950: v('--n-950'),
};

module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx,mdx}',
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Brand blue. 600 is the primary (#2563EB), 900 is the brand navy
        // (#0F1E38) and 50 is Mist (#EFF6FF) from the approved brand sheet.
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1a3a7a',
          900: '#0f1e38',
          950: '#070f1f',
          DEFAULT: '#2563eb',
        },
        navy: {
          DEFAULT: '#0f1e38',
          deep: '#070e1c',
        },
        mist: '#eff6ff',
        // The AI spark: a luminous cyan used sparingly for AI moments (match
        // rings, AI badges, gradient ends). Replaces the old orange accent,
        // which is not part of the RiveTalent identity. Use accent-dark for
        // text on light backgrounds (AA).
        accent: {
          DEFAULT: '#06b6d4',
          light: '#67e8f9',
          dark: '#0e7490',
        },
        // Dark-mode surfaces (fixed values, used with the dark: variant).
        night: {
          950: '#070e1c',
          900: '#0b1527',
          850: '#0f1b30',
          800: '#14223b',
          750: '#192a46',
          700: '#1e3150',
          600: '#2a4066',
        },
        stone: neutral,
        slate: neutral,

        // Semantic, theme-aware tokens. Prefer these in new code: no dark:
        // variant needed.
        canvas: v('--rt-canvas'),
        surface: {
          DEFAULT: v('--rt-surface'),
          2: v('--rt-surface-2'),
          3: v('--rt-surface-3'),
        },
        line: {
          DEFAULT: v('--rt-line'),
          strong: v('--rt-line-strong'),
          // Form-control borders (Input, Select, Textarea): 3:1 against the
          // field fill in both themes. Cards and dividers keep line/line-strong.
          control: v('--rt-line-control'),
        },
        ink: {
          DEFAULT: v('--rt-ink'),
          2: v('--rt-ink-2'),
          3: v('--rt-ink-3'),
          4: v('--rt-ink-4'),
          5: v('--rt-ink-5'),
        },
        primary: {
          DEFAULT: v('--rt-primary'),
          hover: v('--rt-primary-hover'),
          ink: v('--rt-primary-ink'),
          soft: v('--rt-primary-soft'),
          'soft-ink': v('--rt-primary-soft-ink'),
        },
        ai: {
          DEFAULT: v('--rt-ai'),
          ink: v('--rt-ai-ink'),
          soft: v('--rt-ai-soft'),
        },
        success: {
          DEFAULT: v('--rt-success'),
          ink: v('--rt-success-ink'),
          soft: v('--rt-success-soft'),
        },
        warning: {
          DEFAULT: v('--rt-warning'),
          ink: v('--rt-warning-ink'),
          soft: v('--rt-warning-soft'),
        },
        danger: {
          DEFAULT: v('--rt-danger'),
          hover: v('--rt-danger-hover'),
          ink: v('--rt-danger-ink'),
          soft: v('--rt-danger-soft'),
        },
      },
      fontFamily: {
        // Plus Jakarta Sans for everything: headings at 700-800 with tight
        // tracking, UI and body at 400-600.
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        // xs is the floor: nothing readable renders below 12px.
        xs: ['12px', { lineHeight: '1.5' }],
        sm: ['13px', { lineHeight: '1.55' }],
        base: ['15px', { lineHeight: '1.6' }],
        md: ['17px', { lineHeight: '1.6' }],
        lg: ['20px', { lineHeight: '1.45' }],
        xl: ['24px', { lineHeight: '1.35' }],
        '2xl': ['30px', { lineHeight: '1.2' }],
        '3xl': ['38px', { lineHeight: '1.12' }],
        '4xl': ['50px', { lineHeight: '1.06' }],
        '5xl': ['64px', { lineHeight: '1.02' }],

        // Fluid display scale: clamp(min, rem anchor + vw slope, max). The
        // rem anchor keeps headings responsive to browser zoom (WCAG 1.4.4).
        // Min sizes target a 360px phone, max sizes a ~1280px desktop.
        // Landing headline only: two short sentences, one per line. 11.7vw is
        // as large as "Find work there." can go on one line from 320px up.
        hero: ['clamp(1.85rem, 11.7vw, 4.5rem)', { lineHeight: '1', letterSpacing: '-0.045em' }],
        'display-1': ['clamp(2.25rem, 1.3rem + 4.4vw, 4.25rem)', { lineHeight: '1.02', letterSpacing: '-0.035em' }],
        'display-2': ['clamp(1.875rem, 1.25rem + 2.9vw, 3.25rem)', { lineHeight: '1.06', letterSpacing: '-0.03em' }],
        'display-3': ['clamp(1.5rem, 1.18rem + 1.6vw, 2.25rem)', { lineHeight: '1.12', letterSpacing: '-0.025em' }],
        'fluid-h2': ['clamp(1.5rem, 1.29rem + 1.05vw, 2rem)', { lineHeight: '1.18', letterSpacing: '-0.02em' }],
        'fluid-lead': ['clamp(1.0625rem, 1.01rem + 0.28vw, 1.25rem)', { lineHeight: '1.6' }],
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '16px',
        xl: '24px',
        '2xl': '32px',
      },
      boxShadow: {
        // Soft navy-tinted elevation. The *-brand names are kept for the
        // existing call sites and now share the same scale.
        xs: '0 1px 2px rgba(15,30,56,0.06)',
        card: '0 1px 2px rgba(15,30,56,0.05), 0 1px 3px rgba(15,30,56,0.06)',
        raised: '0 8px 24px -10px rgba(15,30,56,0.18), 0 2px 6px -2px rgba(15,30,56,0.06)',
        float: '0 24px 64px -20px rgba(15,30,56,0.30), 0 8px 20px -8px rgba(15,30,56,0.12)',
        'sm-brand': '0 1px 3px rgba(15,30,56,0.07)',
        'md-brand': '0 6px 18px -8px rgba(15,30,56,0.16)',
        'lg-brand': '0 14px 36px -14px rgba(15,30,56,0.22)',
        'xl-brand': '0 24px 64px -20px rgba(15,30,56,0.30)',
      },
      backgroundImage: {
        // The shade behind text on a photo. It goes on the element that holds
        // the text, with the top padding it fades out over (pt-24, or pt-12 on
        // tiles), so it always reaches as high as the text does.
        shade: 'linear-gradient(to top, rgb(10 20 40 / 0.88), rgb(10 20 40 / 0.68) calc(100% - 6rem), rgb(10 20 40 / 0.4) calc(100% - 3.5rem), rgb(10 20 40 / 0.13) calc(100% - 1.5rem), rgb(10 20 40 / 0))',
        'shade-tile': 'linear-gradient(to top, rgb(7 14 28 / 0.9), rgb(7 14 28 / 0.68) calc(100% - 3rem), rgb(7 14 28 / 0.4) calc(100% - 1.75rem), rgb(7 14 28 / 0.13) calc(100% - 0.75rem), rgb(7 14 28 / 0))',
        // Desktop headers, where the text is on the left. The stops are set
        // from the edge of the 1200px page column, so they follow it.
        'shade-side': 'linear-gradient(to right, rgb(10 20 40 / 0.92), rgb(10 20 40 / 0.76) calc(max(0px, 50% - 600px) + 520px), rgb(10 20 40 / 0.54) calc(max(0px, 50% - 600px) + 840px), rgb(10 20 40 / 0) calc(max(0px, 50% - 600px) + 1160px))',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.16, 1, 0.3, 1)',
        standard: 'cubic-bezier(0.2, 0, 0, 1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.24s ease both',
        'slide-up': 'slideUp 0.42s cubic-bezier(0.16,1,0.3,1) both',
        'modal-in': 'modalIn 0.28s cubic-bezier(0.16,1,0.3,1) both',
        'toast-in': 'toastIn 0.3s cubic-bezier(0.16,1,0.3,1) both',
        shimmer: 'shimmer 1.5s ease infinite',
        'spin-slow': 'spin 2s linear infinite',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { transform: 'translateY(14px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        modalIn: { from: { transform: 'scale(0.97) translateY(8px)', opacity: '0' }, to: { transform: 'scale(1) translateY(0)', opacity: '1' } },
        toastIn: { from: { transform: 'translateY(16px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        shimmer: { '0%': { backgroundPosition: '200% 0' }, '100%': { backgroundPosition: '-200% 0' } },
      },
      screens: { xs: '480px' },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('@tailwindcss/forms'),
  ],
};
