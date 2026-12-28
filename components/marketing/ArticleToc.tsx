// "In this guide" contents list for long-form articles. Sticky beside the
// text on desktop, a compact card above it on smaller screens. Server-safe.
import { List } from 'lucide-react';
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
    <nav aria-label={title} className={cn('rounded-lg border border-line bg-surface p-5 shadow-xs lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none', className)}>
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-ink-4">
        <List className="h-3.5 w-3.5" aria-hidden="true" />
        {title}
      </p>
      <ol className="mt-3 space-y-0.5 lg:border-l lg:border-line">
        {items.map((it, i) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className="flex min-h-[44px] items-start gap-2.5 rounded-md py-2 text-sm leading-snug text-ink-3 transition-colors hover:text-ink lg:-ml-px lg:min-h-0 lg:rounded-none lg:border-l-2 lg:border-transparent lg:py-1.5 lg:pl-4 lg:hover:border-primary"
            >
              <span className="w-5 shrink-0 text-xs font-bold text-ink-4 tabular lg:hidden" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0">{it.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
