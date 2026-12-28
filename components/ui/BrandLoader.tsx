// components/ui/BrandLoader.tsx: branded loading state for the web app.
// The Match Link mark sits inside a thin track, turning as it does everywhere,
// while a blue arc orbits it. Paused animations stop the mark, not the arc: it
// says that something is loading. Reduced motion stops both.
import { LogoMark } from '@/components/brand/Logo';
import { cn } from '@/lib/utils';

export function BrandLoader({ size = 64, label, className }: { size?: number; label?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-4', className)} role="status" aria-live="polite">
      <div className="relative grid place-items-center" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <circle cx="32" cy="32" r="30" fill="none" strokeWidth="2" className="stroke-line" />
          <g className="rt-orbit">
            <circle
              cx="32" cy="32" r="30" fill="none" strokeWidth="2.5" strokeLinecap="round"
              strokeDasharray="44 200" className="stroke-brand-600"
            />
          </g>
        </svg>
        {/* Loading is short, so the first turn starts at once. */}
        <LogoMark title="" className="h-auto w-[56%] [&_path]:[animation-delay:0s]" />
      </div>
      <span className={label ? 'text-sm font-medium text-ink-3' : 'sr-only'}>{label || 'Loading'}</span>
    </div>
  );
}

/** Full-height centered branded loader for route/page loading states. */
export function BrandLoaderScreen({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6">
      <BrandLoader label={label} />
    </div>
  );
}
