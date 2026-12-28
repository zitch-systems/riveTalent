// A pay range drawn on a $0-based scale. The figures are always printed next to
// it, so the bar itself is hidden from assistive technology. Server-safe.
import { cn } from '@/lib/utils';

export function RangeBar({ low, high, max, className }: { low: number; high: number; max: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('relative block h-1.5 rounded-full bg-surface-3', className)}>
      <span
        className="absolute inset-y-0 rounded-full bg-primary"
        style={{ left: `${(low / max) * 100}%`, width: `${((high - low) / max) * 100}%` }}
      />
    </span>
  );
}
