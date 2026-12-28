import Link from 'next/link';
import { buttonVariants } from '@/components/ui/Button';
import { StatusJobSearch, StatusScreen } from '@/components/system/StatusScreen';
import { CATEGORIES } from '@/lib/seo-slices';
import officeWalk from '@/public/images/scenes/office-walk.jpg';

// Rendered when app/jobs/[id]/page.tsx calls notFound(): an id we have no
// record of (a closed role we still know about gets the page's own "position
// closed" view instead). ./layout.tsx generateMetadata already sets the
// title and noindex. Server-rendered with no client JS.
export default function JobNotFound() {
  return (
    <StatusScreen
      photo={officeWalk}
      photoClassName="object-[24%_50%]"
      title="This role is no longer available"
      description="The listing may have closed or been removed, or the link may be incomplete. Search live roles, or browse a category below."
    >
      <StatusJobSearch id="job-not-found-search" className="mt-6" />

      <nav aria-labelledby="job-not-found-browse" className="mt-9">
        <h2 id="job-not-found-browse" className="text-md font-bold tracking-[-0.015em] text-ink">Browse by category</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.map(({ slug, label }) => (
            <li key={slug}>
              <Link
                href={`/jobs/category/${slug}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink-2 transition-colors duration-150 hover:border-primary/50 hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'mt-6 w-full sm:w-auto' })}>
          Browse all jobs
        </Link>
      </nav>
    </StatusScreen>
  );
}
