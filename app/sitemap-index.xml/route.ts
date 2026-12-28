// app/sitemap-index.xml/route.ts — the sitemap index (see lib/sitemap.ts).
// robots.ts points crawlers here, and next.config.js serves it at
// /sitemap.xml too. It is refreshed daily so a new month gets its file.
import { sitemapIndex } from '@/lib/sitemap';

export const dynamic = 'force-static';
export const revalidate = 86400;

export function GET() {
  return new Response(sitemapIndex(), { headers: { 'Content-Type': 'application/xml' } });
}
