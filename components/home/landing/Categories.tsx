import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import { compactCount } from '@/components/home/deep-ocean/helpers';

// Browse by the work you do: a staggered photo wall. Each tile links to
// /jobs/category/<slug> (slugs from lib/seo-slices.ts). Counts come live from
// fetchCategoryCounts (keyed by the same slug, which equals the DB `category`
// value); falls back to a generic label when a count is unavailable so we
// never render "0 open roles" from a query miss.
export const CATEGORY_SLUGS = ['engineering', 'design', 'marketing', 'data', 'finance', 'operations', 'hr', 'sales'];

// Tall and square tiles alternate, so both phone columns (and all four desktop
// columns) end level. `order` re-pairs them when there are four columns.
const TILES = [
  { slug: 'engineering', name: 'Engineering',          photo: 'engineering', tall: true,  order: 'md:order-1' },
  { slug: 'design',      name: 'Design',               photo: 'design',      tall: false, order: 'md:order-2' },
  { slug: 'data',        name: 'Data & AI',            photo: 'data',        tall: true,  order: 'md:order-3' },
  { slug: 'operations',  name: 'Operations & Support', photo: 'operations',  tall: false, order: 'md:order-4' },
  { slug: 'sales',       name: 'Sales',                photo: 'sales',       tall: true,  order: 'md:order-5' },
  { slug: 'marketing',   name: 'Marketing',            photo: 'marketing',   tall: false, order: 'md:order-7' },
  { slug: 'finance',     name: 'Finance',              photo: 'finance',     tall: true,  order: 'md:order-6' },
  { slug: 'hr',          name: 'People & HR',          photo: 'people',      tall: false, order: 'md:order-8' },
];

export function Categories({ counts = {} }: { counts?: Record<string, number> }) {
  return (
    <section aria-labelledby="work-title" className="pb-14 sm:pb-24">
      <Container>
        <h2 id="work-title" className="text-display-2 font-extrabold text-ink">What do you do?</h2>

        {/* One row unit is a quarter of a square tile, its gap included. */}
        <ul
          style={{ '--unit': 'calc((100vw - 28px) / 8)', '--unit-wide': 'calc((min(100vw, 1200px) - 40px) / 16)' } as CSSProperties}
          className="-mb-3 mt-5 grid auto-rows-[var(--unit)] grid-cols-2 gap-x-3 sm:mt-9 md:-mb-4 md:auto-rows-[var(--unit-wide)] md:grid-cols-4 md:gap-x-4"
        >
          {TILES.map(({ slug, name, photo, tall, order }) => {
            const n = counts[slug];
            return (
              <li key={slug} className={cn('pb-3 md:pb-4', tall ? 'row-span-5' : 'row-span-4', order)}>
                <Link href={`/jobs/category/${slug}`} prefetch={false} className="group relative block h-full overflow-hidden rounded-lg bg-navy">
                  <Image
                    src={`/images/work/${photo}.jpg`}
                    alt=""
                    fill
                    sizes="(min-width: 1200px) 272px, (min-width: 768px) 24vw, 45vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                  />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#070e1c]/90 via-[#070e1c]/35 via-45% to-transparent to-75%" />
                  <span className="absolute inset-x-0 bottom-0 p-3.5 text-white sm:p-5">
                    <span className="block text-md font-bold leading-tight tracking-[-0.015em] sm:text-lg">{name}</span>
                    <span className="mt-1 block text-[13px] text-white/85">
                      {n && n > 0 ? `${compactCount(n)} open ${n === 1 ? 'role' : 'roles'}` : 'Browse open roles'}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
