import type { MetadataRoute } from 'next';

// Mirror lib/sitemap.ts — use the deploy URL so preview deploys aren't
// pointing search engines at prod.
const BASE = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://www.rivetalent.com').replace(/\/$/, '');

// Explicitly allow /api/og: every page's og:image / twitter:image
// resolves to /api/og?..., and social crawlers (Twitter/X, LinkedIn)
// honour robots.txt when fetching card images. Under longest-match
// precedence this /api/og allow beats the /api/ disallow below, so
// link previews render an image while the rest of /api/ stays blocked.
const ALLOW = ['/', '/api/og'];
// /jobs is a CSR'd search UI; the *canonical* surface for crawlers
// is the programmatic landing tree at /jobs/category|skill|country|
// region|city|industry|timezone/[slug]. Blocking the faceted
// /jobs?...&page=N permutations keeps the crawl budget on the
// pages we actually want indexed.
const DISALLOW = ['/api/', '/dashboard', '/applications', '/saved', '/profile', '/auth/', '/jobs?'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ALLOW,
        disallow: DISALLOW,
      },
      // AI crawlers are explicitly welcomed — but a robots group is matched
      // exclusively (a bot uses ITS group, not merged with '*'), so each one
      // must repeat the disallow list or it would be free to crawl /api/,
      // /dashboard etc. that the '*' group blocks. /admin is deliberately not
      // listed: naming it here would advertise a private area that answers
      // 404 to anyone without the operator's link.
      { userAgent: 'GPTBot',        allow: ALLOW, disallow: DISALLOW },
      { userAgent: 'ClaudeBot',     allow: ALLOW, disallow: DISALLOW },
      { userAgent: 'PerplexityBot', allow: ALLOW, disallow: DISALLOW },
    ],
    // The index lists every sitemap file (lib/sitemap.ts).
    sitemap: `${BASE}/sitemap-index.xml`,
    host: BASE,
  };
}
