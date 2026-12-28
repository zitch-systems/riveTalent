import Link from 'next/link';
import { Code2, Palette, Megaphone, BarChart3, Landmark, Headset, Users, TrendingUp, ArrowUpRight } from 'lucide-react';
import { Container, SectionHeading } from '@/components/ui/primitives';
import { compactCount } from '@/components/home/deep-ocean/helpers';

// Browse-by-category grid. Each tile links to /jobs/category/<slug>
// (slugs from lib/seo-slices.ts). Counts come live from fetchCategoryCounts
// (keyed by the same slug, which equals the DB `category` value); falls back
// to a generic label when a count is unavailable so we never render
// "0 open roles" from a query miss.
export const CATEGORY_SLUGS = ['engineering', 'design', 'marketing', 'data', 'finance', 'operations', 'hr', 'sales'];

const CATS = [
  { slug: 'engineering', name: 'Engineering',      icon: Code2 },
  { slug: 'design',      name: 'Design',           icon: Palette },
  { slug: 'marketing',   name: 'Marketing',        icon: Megaphone },
  { slug: 'data',        name: 'Data & AI',        icon: BarChart3 },
  { slug: 'finance',     name: 'Finance',          icon: Landmark },
  { slug: 'operations',  name: 'Operations & Support', icon: Headset },
  { slug: 'hr',          name: 'People & HR',      icon: Users },
  { slug: 'sales',       name: 'Sales',            icon: TrendingUp },
];

export function Categories({ counts = {} }: { counts?: Record<string, number> }) {
  return (
    <section className="bg-surface py-20 sm:py-28 dark:bg-night-900">
      <Container>
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading
            eyebrow="Browse by category"
            title="Wherever your skills are, there's a remote role"
            description="Pick a lane and jump straight into live openings, updated throughout the day."
          />
          <Link href="/jobs" className="inline-flex shrink-0 items-center gap-1.5 text-[15px] font-semibold text-primary-ink hover:underline">
            View all jobs <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {CATS.map(({ slug, name, icon: Icon }) => {
            const n = counts[slug];
            return (
              <li key={slug}>
                <Link
                  href={`/jobs/category/${slug}`}
                  className="group flex h-full flex-col rounded-lg border border-line bg-canvas p-4 transition-[border-color,background-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:bg-surface hover:shadow-raised sm:p-5 motion-reduce:hover:translate-y-0 dark:bg-night-850 dark:hover:bg-night-800"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-primary-soft text-primary-ink transition-colors group-hover:bg-primary group-hover:text-white">
                      <Icon className="h-5 w-5" strokeWidth={1.9} />
                    </span>
                    <ArrowUpRight className="h-4 w-4 text-ink-5 transition-colors group-hover:text-primary-ink" aria-hidden="true" />
                  </div>
                  <span className="mt-6 text-base font-bold tracking-[-0.01em] text-ink">{name}</span>
                  <span className="mt-1 text-[13px] text-ink-4">
                    {n && n > 0 ? <><b className="font-semibold text-ink-2">{compactCount(n)}</b> open {n === 1 ? 'role' : 'roles'}</> : 'Browse open roles'}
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
