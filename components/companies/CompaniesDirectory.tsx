'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Search, Briefcase, ArrowRight, Star, X } from 'lucide-react';
import { companySlug } from '@/lib/company-slug';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';

export interface Company {
  name: string;
  logo?: string;
  jobCount: number;
  categories: string[];
  featured?: boolean;
}

// Client island for the companies directory. The full list is passed in from
// the Server Component (already rendered into the initial HTML for SEO), so
// this only owns the client-side search filter — no data fetching, no
// loading skeleton, no empty-on-first-paint flash.
export function CompaniesDirectory({ companies }: { companies: Company[] }) {
  const [q, setQ] = useState('');

  const filtered = companies.filter(c =>
    !q || c.name.toLowerCase().includes(q.toLowerCase())
  );
  const featured = filtered.filter(c => c.featured).slice(0, 8);

  return (
    <>
      {/* Search */}
      <div className="relative mb-10 max-w-xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-4" aria-hidden="true" />
        <Input
          value={q} onChange={e => setQ(e.target.value)}
          placeholder="Search companies…"
          aria-label="Search companies"
          className="h-12 pl-11 pr-12"
        />
        {q && (
          <button
            type="button"
            onClick={() => setQ('')}
            aria-label="Clear search"
            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-md text-ink-4 transition-colors hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Featured companies — only shown when not searching */}
      {!q && featured.length > 0 && (
        <section aria-labelledby="featured-companies" className="mb-14">
          <h2 id="featured-companies" className="flex items-center gap-2 text-xl font-extrabold tracking-[-0.02em] text-ink">
            <Star className="h-5 w-5 text-primary" aria-hidden="true" />
            Featured companies
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4">
            {featured.map(company => (
              <Link key={company.name} href={`/companies/${companySlug(company.name)}`}
                className="group flex flex-col items-center rounded-lg border border-line bg-surface p-5 text-center shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0">
                <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-[16px] bg-navy text-2xl font-extrabold text-white shadow-raised dark:bg-brand-600" aria-hidden="true">
                  <span className="truncate px-1">{company.logo ?? company.name[0]}</span>
                </div>
                <p className="mt-4 max-w-full truncate text-[15px] font-bold text-ink transition-colors group-hover:text-primary-ink">
                  {company.name}
                </p>
                <p className="mt-1 text-xs font-medium text-ink-4">
                  {company.jobCount} {company.jobCount === 1 ? 'job' : 'jobs'}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* All companies */}
      <section aria-labelledby="all-companies">
        <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
          <h2 id="all-companies" aria-live="polite" className="text-xl font-extrabold tracking-[-0.02em] text-ink">
            {q ? `${filtered.length} companies` : 'All companies'}
          </h2>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            className="mt-6 rounded-lg border border-dashed border-line-strong bg-surface"
            art={<SearchArt />}
            title="No companies found."
            description="Try a different search."
            actions={q ? <Button variant="secondary" onClick={() => setQ('')}>Clear search</Button> : undefined}
          />
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map(company => {
              const slug = companySlug(company.name);
              return (
                <Link key={company.name} href={`/companies/${slug}`}
                  className="group flex flex-col rounded-lg border border-line bg-surface p-5 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:hover:translate-y-0 sm:p-6">
                  <div className="flex-1">
                    <div className="flex items-start gap-4">
                      <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-[13px] bg-primary-soft text-xl font-extrabold text-primary-ink" aria-hidden="true">
                        <span className="truncate px-1">{company.logo ?? company.name[0]}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-bold text-ink transition-colors group-hover:text-primary-ink">
                          {company.name}
                        </p>
                        {company.categories.length > 0 && (
                          <p className="mt-0.5 truncate text-xs capitalize text-ink-4">
                            {company.categories.slice(0, 2).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    {company.categories.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {company.categories.slice(0, 3).map(cat => (
                          <Badge key={cat} tone="neutral" size="sm" className="capitalize">
                            {cat}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold text-primary-ink">
                      <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                      {company.jobCount} open {company.jobCount === 1 ? 'role' : 'roles'}
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink-5 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-ink motion-reduce:transition-none" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
