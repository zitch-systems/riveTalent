'use client';
// components/dashboard/RecommendedJobs.tsx
//
// "Recommended for you" row on /dashboard. Fetches once on mount
// from /api/recommendations and renders compact job cards: a swipeable
// row on phones, a grid from `sm` up. Self-hides when the API has nothing
// useful to ship (cold-start path with no featured jobs either).
//
// The label flips between "Recommended for you" and "Featured roles"
// depending on the `basis` flag the API returns — so a brand-new
// visitor sees an honest title instead of a misleading "personalised"
// one against featured rows they happen to share zero history with.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { CATEGORY_META, cn, formatSalary } from '@/lib/utils';
import { statedLocation } from '@/lib/jobs/location-disclosure';
import { CompanyMask } from '@/components/jobs/CompanyMask';
import { Badge, Skeleton, cardVariants } from '@/components/ui/primitives';
import { CompanyAvatar, MoreLink, SectionHeader } from '@/components/member/ui';

interface RecommendedJob {
  id:       string;
  title:    string;
  company:  string;
  logo?:    string;
  category: string;
  location: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  featured?: boolean;
  isNew?:    boolean;
}

// One row that scrolls sideways on phones (bleeding to the screen edge, so
// the next card peeks in) and becomes a grid from `sm` up.
// `relative`: positioned descendants (CompanyMask's sr-only note) must be
// contained by the scroller, or off-screen cards widen the whole page.
const ROW = 'relative -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 no-scrollbar sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3';
const ITEM = 'w-[82%] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none';

export function RecommendedJobs() {
  const [jobs, setJobs]   = useState<RecommendedJob[]>([]);
  const [basis, setBasis] = useState<'history' | 'featured' | 'error' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/recommendations', { cache: 'no-store' });
        if (!res.ok) throw new Error('rec-fetch-failed');
        const data = await res.json();
        if (cancelled) return;
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setBasis(data.basis ?? null);
      } catch {
        if (!cancelled) { setJobs([]); setBasis('error'); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    // Mirror the loaded layout as closely as possible — same card count
    // (the API returns up to 6) and ~the same card/header heights — so the
    // skeleton→content swap doesn't reflow the application/saved-job
    // sections below it.
    return (
      <div role="status" aria-label="Loading recommended jobs">
        <div className="mb-4 space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3.5 w-64 max-w-full" />
        </div>
        <div className={cn(ROW, 'overflow-hidden')}>
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className={cn(ITEM, 'h-[136px] rounded-lg')} />)}
        </div>
      </div>
    );
  }

  if (jobs.length === 0) return null;

  const title = basis === 'history' ? 'Recommended for you' : 'Featured remote roles';
  const subtitle = basis === 'history'
    ? 'Based on the jobs you’ve saved and applied to.'
    : 'Curated picks from the freshest active postings.';

  return (
    <section aria-labelledby="recommended-jobs-title">
      <SectionHeader
        id="recommended-jobs-title"
        title={title}
        description={subtitle}
        action={<MoreLink href="/jobs">Browse all</MoreLink>}
      />
      <ul className={ROW}>
        {jobs.slice(0, 6).map(j => {
          const cat = CATEGORY_META[j.category as keyof typeof CATEGORY_META] ?? CATEGORY_META['other'];
          const salary = formatSalary(j.salaryMin ?? undefined, j.salaryMax ?? undefined, j.currency);
          return (
            <li key={j.id} className={ITEM}>
              <Link
                href={`/jobs/${j.id}`}
                className={cn(cardVariants({ variant: 'interactive', padding: 'none' }), 'group flex h-full flex-col gap-3 p-4')}
              >
                <div className="flex items-start gap-3">
                  <CompanyAvatar logo={j.logo} company={j.company} />
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-primary-ink">
                      {j.title}
                    </h3>
                    <p className="mt-0.5 truncate text-[13px] text-ink-3"><CompanyMask company={j.company} /></p>
                  </div>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-ink-3">
                  {j.featured && <Badge tone="primary" size="sm">Featured</Badge>}
                  {/* Category label only: CATEGORY_META's emoji glyphs aren't part of the visual language. */}
                  <Badge tone="neutral" size="sm">{cat.label}</Badge>
                  {statedLocation(j.location) && (
                    <span className="flex min-w-0 items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{j.location}</span>
                    </span>
                  )}
                </div>
                {salary && (
                  <p className="tabular mt-auto border-t border-line pt-3 text-[13px] font-semibold text-ink-2">{salary}</p>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
