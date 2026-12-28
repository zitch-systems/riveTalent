// "In this guide" contents list for long-form articles. Sticky beside the
// text on desktop, a plain list above it on smaller screens. Server-safe.
import { cn } from '@/lib/utils';

/** Stable, unique anchor ids for a list of headings. */
export function headingIds(headings: string[]): string[] {
  const seen = new Map<string, number>();
  return headings.map(h => {
    const base = h.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'section';
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}-${n + 1}`;
  });
}

export function ArticleToc({ items, title = 'In this guide', className }: {
  items: { id: string; label: string }[];
  title?: string;
  className?: string;
}) {
  if (items.length < 2) return null;
  return (
    <nav aria-label={title} className={cn('border-l-2 border-line lg:border-l', className)}>
      <p className="pl-4 text-sm font-bold text-ink">{title}</p>
      <ol className="mt-1.5">
        {items.map(it => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className="flex min-h-[44px] items-center py-1.5 pl-4 text-base leading-snug text-ink-3 transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:-ml-px lg:min-h-0 lg:border-l-2 lg:border-transparent lg:text-sm lg:hover:border-primary"
            >
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
