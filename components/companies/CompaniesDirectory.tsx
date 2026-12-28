'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Search, X } from 'lucide-react';
import { companySlug } from '@/lib/company-slug';
import { EmptyState } from '@/components/ui/primitives';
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
      <div className="relative max-w-xl">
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
            className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-md text-ink-4 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Featured companies, only shown when not searching */}
      {!q && featured.length > 0 && (
        <section aria-labelledby="featured-companies" className="mt-9 sm:mt-12">
          <h2 id="featured-companies" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">Featured companies</h2>
          <CompanyList companies={featured} />
        </section>
      )}

      {/* All companies */}
      <section aria-labelledby="all-companies" className="mt-9 sm:mt-12">
        <h2 id="all-companies" aria-live="polite" className="text-xl font-extrabold tracking-[-0.025em] text-ink sm:text-2xl">
          {q ? `${filtered.length} ${filtered.length === 1 ? 'company' : 'companies'}` : 'All companies'}
        </h2>

        {filtered.length === 0 ? (
          <EmptyState
            className="mt-6 rounded-lg border border-dashed border-line-strong bg-surface"
            art={<SearchArt />}
            title="No companies found."
            description="Try a different search."
            actions={q ? <Button variant="secondary" onClick={() => setQ('')}>Clear search</Button> : undefined}
          />
        ) : (
          <CompanyList companies={filtered} />
        )}
      </section>
    </>
  );
}

function CompanyList({ companies }: { companies: Company[] }) {
  return (
    <ul className="mt-3 grid sm:mt-5 sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
      {companies.map(company => (
        <li key={company.name} className="border-t border-line">
          <Link
            href={`/companies/${companySlug(company.name)}`}
            className="group flex min-h-[72px] items-center gap-4 rounded-sm py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-md bg-navy text-lg font-extrabold text-white dark:bg-surface-3">
              <span className="truncate px-1">{company.logo ?? company.name[0]}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-md font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink">{company.name}</span>
              {company.categories.length > 0 && (
                <span className="mt-0.5 block truncate text-sm capitalize text-ink-4">{company.categories.slice(0, 3).join(', ')}</span>
              )}
            </span>
            <span className="tabular shrink-0 text-sm font-semibold text-ink-3">
              {company.jobCount} {company.jobCount === 1 ? 'role' : 'roles'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
