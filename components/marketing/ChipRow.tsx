// In-page topic links. One swipeable row on phones, so it never pushes the
// content down; wraps from sm up. Server-safe.
import { cn } from '@/lib/utils';

export function ChipRow({ label, items, className }: { label: string; items: { href: string; label: string }[]; className?: string }) {
  return (
    <nav aria-label={label} className={cn('-mx-5 sm:mx-0', className)}>
      <ul className="flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {items.map(item => (
          <li key={item.href} className="shrink-0">
            <a
              href={item.href}
              className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm font-semibold text-ink-2 transition-colors hover:border-primary/50 hover:text-primary-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
