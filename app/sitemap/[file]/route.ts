// app/sitemap/[file]/route.ts — the sitemap's files (see lib/sitemap.ts).
//
// Each file is made when a crawler first asks for it and kept for a day, so a
// build reads no jobs. If a refresh fails, the last good file stays.
import { monthOfJobs, sitePages } from '@/lib/sitemap';

export const dynamic = 'force-static';
export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const month = /^jobs-(\d{4}-\d{2})\.xml$/.exec(file)?.[1];
  const body = file === '0.xml' ? sitePages() : month ? await monthOfJobs(month) : null;
  if (!body) return new Response('Not found', { status: 404 });
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
