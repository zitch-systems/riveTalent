import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './deep-ocean.css';
// NOTE: member.css is intentionally NOT imported here. It's ~28KB of
// `.member-*` styles used only by the signed-in shell, so it's imported in
// app/(member)/layout.tsx instead — keeping it off the render-blocking CSS
// path for the landing and every other marketing route.
import { Analytics }      from '@vercel/analytics/next';
import { SpeedInsights }  from '@vercel/speed-insights/next';
import { ThemeProvider }  from '@/components/providers/ThemeProvider';
import { AuthSyncProvider } from '@/components/providers/AuthSyncProvider';
import { Header }         from '@/components/layout/Header';
import { Footer }         from '@/components/layout/Footer';
import { BottomNav }      from '@/components/layout/BottomNav';
import { MainShell }      from '@/components/layout/MainShell';
import { RouteProgress }  from '@/components/layout/RouteProgress';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { ModalRoot }      from '@/components/ui/Modal';
import { PWAInstall }     from '@/components/ui/PWAInstall';

// next/font self-hosts the woff2 files at build time and inlines the
// @font-face declarations into the document, eliminating the
// render-blocking round trips to fonts.googleapis.com + fonts.gstatic.com
// that were the single biggest LCP contributor (~1.6s of blocking time
// per the Lighthouse report). `display: 'swap'` shows the system fallback
// immediately and swaps in the web font when it lands.
// Plus Jakarta Sans is the RiveTalent AI typeface (the wordmark is set in
// its Bold). One variable font file covers display (700-800) and UI/body
// (400-600). Loaded once here and exposed as --font-jakarta.
const fontJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-jakarta',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.rivetalent.com'),
  // NOTE: do NOT set a site-wide `alternates.canonical` here. In the Next
  // Metadata API a root-layout canonical is inherited by every page that
  // doesn't set its own — which previously stamped the HOMEPAGE URL onto
  // /blog, /about, the legal pages, etc., telling Google they're duplicates
  // of the homepage. With no default, those pages self-canonicalize (correct);
  // content pages set their own `alternates.canonical` explicitly.
  title: { default: 'RiveTalent AI – Remote Jobs in Nigeria & Worldwide', template: '%s | RiveTalent AI' },
  description: 'Find remote jobs from companies around the world. Search engineering, design, marketing, finance and more. Browse free.',
  keywords: [
    'remote jobs Nigeria', 'work from home Nigeria', 'remote work Africa', 'online jobs Nigeria',
    'remote jobs 2025', 'remote jobs Lagos', 'remote jobs Abuja', 'remote engineering jobs',
    'remote design jobs', 'remote marketing jobs', 'remote finance jobs', 'work from home Africa',
    'global remote jobs', 'telecommute jobs Nigeria', 'work remotely Nigeria'
  ],
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 } },
  openGraph: {
    type: 'website', locale: 'en_NG', siteName: 'RiveTalent AI',
    title: 'RiveTalent AI – Find Remote Jobs in Nigeria & Worldwide',
    description: 'Browse remote jobs in engineering, design, marketing and more.',
    images: [{ url: '/api/og', width: 1200, height: 630, alt: 'RiveTalent AI – Remote Jobs Board' }],
  },
  twitter: { card: 'summary_large_image', title: 'RiveTalent AI – Remote Jobs', description: 'Find remote jobs. Search from Nigeria, Kenya, South Africa and beyond — engineering, design, marketing and more.', images: ['/api/og'] },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icons/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-32.png', sizes: '32x32' },
      { url: '/icons/icon-16.png', sizes: '16x16' },
    ],
    apple: '/icons/apple-touch-icon.png',
    shortcut: '/icons/icon-32.png',
  },
  // Not 'black-translucent': it draws a white clock over the white header.
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'RiveTalent AI' },
  other: { 'mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, maximumScale: 5,
  // viewport-fit=cover is what makes env(safe-area-inset-*) resolve to real
  // values on notched iOS / Android. Without it the insets are 0 and the
  // .pb-safe on the BottomNav + the .app-main offsets below are no-ops, which
  // is exactly why content was clipping under the home indicator / nav bar.
  viewportFit: 'cover',
  // Matches the header surface so the mobile browser chrome blends in.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)',  color: '#070e1c' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-scroll-behavior: smooth scrolling is for links within a page. Without
    // it Next.js also glides every new page up from where the last one was left.
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth" className={fontJakarta.variable}>
      <head>
        {/* Whoever paused the animations (lib/motion.ts) sees none, not even
            before the page's code arrives. */}
        <script dangerouslySetInnerHTML={{ __html: `try{if(localStorage.getItem('rt-motion')==='off')document.documentElement.dataset.motion='off'}catch(e){}` }} />
        {/* Canonical is set per-page via `alternates.canonical` in each
            page's Metadata. A hard-coded site-wide <link rel="canonical">
            here was emitting a SECOND canonical on every page pointing at
            the homepage — Google ignores both when they conflict. */}
        <meta name="ai-content-declaration" content="human-authored" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM reference" />
        <link rel="alternate" type="text/plain" href="/ai.txt"   title="AI content-use policy" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          '@context':'https://schema.org',
          '@graph': [
            {
              '@type':'WebSite',
              '@id': 'https://www.rivetalent.com/#website',
              name:'RiveTalent AI',
              url: 'https://www.rivetalent.com',
              description:'Remote job board for Nigerian and African job seekers. Remote roles in engineering, design, marketing, product and more. Browse free.',
              potentialAction:{
                '@type':'SearchAction',
                target:{ '@type':'EntryPoint', urlTemplate:'https://www.rivetalent.com/jobs?q={search_term_string}' },
                'query-input':'required name=search_term_string'
              }
            },
            {
              '@type': 'Organization',
              '@id': 'https://www.rivetalent.com/#organization',
              name: 'RiveTalent AI',
              url: 'https://www.rivetalent.com',
              logo: 'https://www.rivetalent.com/icons/apple-touch-icon.png',
              // sameAs tells search engines (and AI assistants) which social
              // profiles are officially ours, so they link to the right ones
              // in Knowledge Panels and answer snippets.
              sameAs: [
                'https://x.com/remotejobs44',
                'https://facebook.com/remotejobs44',
                'https://linkedin.com/company/remotejobs44',
                'https://www.tiktok.com/@remotejobs_44',
                'https://youtube.com/@remotejobs44'
              ],
              contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'hello@rivetalent.com' }
            },
            {
              // SoftwareApplication/WebApplication describes the PRODUCT
              // itself (the PWA), distinct from the WebSite (the pages) and
              // the Organization (the company). It's what lets Google show a
              // pricing/app rich result and lets ChatGPT / Perplexity / Claude
              // answer "how much is RiveTalent AI / what does it do" with the
              // canonical tiers + feature list instead of guessing.
              // NOTE: no aggregateRating is emitted on purpose — we don't yet
              // collect first-party reviews, and inventing star ratings
              // violates Google's structured-data policy. Add it here once a
              // real review pipeline exists.
              '@type': 'WebApplication',
              '@id': 'https://www.rivetalent.com/#app',
              name: 'RiveTalent AI',
              url: 'https://www.rivetalent.com',
              applicationCategory: 'BusinessApplication',
              applicationSubCategory: 'Job Search',
              operatingSystem: 'Web, iOS, Android',
              browserRequirements: 'Requires a modern browser. Installable as a PWA.',
              inLanguage: 'en',
              isAccessibleForFree: true,
              publisher: { '@id': 'https://www.rivetalent.com/#organization' },
              description: 'Remote job board for African talent applying to global companies, with application tracking, AI CV review and AI interview prep.',
              featureList: [
                'Search remote jobs from companies around the world',
                'Filter by category, country, region, time zone, level and salary',
                'Application tracker',
                'AI CV review with ATS keyword gaps and a 0–100 score',
                'AI interview prep with role-specific questions',
                'Installable Progressive Web App',
              ],
              offers: [
                { '@type': 'Offer', name: 'Free', price: '0', priceCurrency: 'NGN', description: 'Browse all jobs and save favourites.' },
                { '@type': 'Offer', name: 'Day Pass', price: '500', priceCurrency: 'NGN', description: '24 hours of apply links and contact emails, up to 10 applications.' },
                { '@type': 'Offer', name: 'Pro Monthly', price: '2999', priceCurrency: 'NGN', description: 'Unlimited applications, employer names, job alerts and AI tools.' },
                { '@type': 'Offer', name: 'Pro Annual', price: '29999', priceCurrency: 'NGN', description: 'Pro, one payment for 12 months.' },
              ],
            }
          ]
        }).replace(/</g, '\\u003c') }} />
        {/* Brand colour vars for any inline style that renders before the
            stylesheets land. The full token set lives in app/globals.css. */}
        <style dangerouslySetInnerHTML={{ __html: `
          :root {
            --brand-50:#eff6ff; --brand-100:#dbeafe; --brand-200:#bfdbfe;
            --brand-300:#93c5fd; --brand-400:#60a5fa; --brand-500:#3b82f6;
            --brand-600:#2563eb; --brand-700:#1d4ed8; --brand-800:#1a3a7a;
            --brand-900:#0f1e38; --brand-950:#070f1f;
            --accent:#06b6d4;
          }
        `}} />
      </head>
      <body className="min-h-dvh flex flex-col antialiased bg-canvas text-ink font-sans">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange={false}>
          {/* AuthSyncProvider drives the Supabase session sync + the
              random-logout-protection auth-state listener exactly once
              per session. It renders {children} directly so it doesn't
              introduce a wrapper DOM node. */}
          <AuthSyncProvider>
            <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-primary focus:text-white focus:rounded-lg focus:font-semibold">
              Skip to content
            </a>
            <RouteProgress />
            <Header />
            {/* app-main (globals.css) reserves the fixed Header height and the
                safe area above it, so children never sit under the notch. The
                Footer clears the BottomNav and the home indicator below. */}
            <MainShell>
              {children}
            </MainShell>
            <Footer />
            <BottomNav />
            <ToastContainer />
            <ModalRoot />
            <PWAInstall />
          </AuthSyncProvider>
          <Analytics />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  );
}
