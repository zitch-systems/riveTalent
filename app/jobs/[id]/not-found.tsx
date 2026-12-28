import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { SearchArt } from '@/components/brand/Illustrations';
import { StatusJobSearch, StatusScreen } from '@/components/system/StatusScreen';
import { CATEGORIES } from '@/lib/seo-slices';

// Rendered when app/jobs/[id]/page.tsx calls notFound(): an id we have no
// record of (a closed role we still know about gets the page's own "position
// closed" view instead). ./layout.tsx generateMetadata already sets the
// title and noindex. Server-rendered with no client JS.
export default function JobNotFound() {
  return (
    <StatusScreen
      art={<SearchArt className="h-[120px]" />}
      eyebrow="Job not found"
      title="This role is no longer available"
      description="The listing may have closed or been removed, or the link may be incomplete. Search live roles, or browse a category below."
    >
      <StatusJobSearch id="job-not-found-search" className="mt-8" />

      <nav aria-labelledby="job-not-found-browse" className="mt-12 w-full max-w-2xl">
        <h2 id="job-not-found-browse" className="text-[13px] font-semibold text-ink-3">
          Browse remote jobs by category
        </h2>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map(({ slug, label }) => (
            <li key={slug}>
              <Link
                href={`/jobs/category/${slug}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink-2 shadow-xs transition-colors duration-150 hover:border-primary/40 hover:bg-primary-soft hover:text-primary-soft-ink sm:min-h-10"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/jobs" className={buttonVariants({ variant: 'ghost', size: 'lg', className: 'mt-5' })}>
          Browse all jobs
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </nav>
    </StatusScreen>
  );
}
