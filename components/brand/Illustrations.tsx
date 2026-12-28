// Spot illustrations for empty, error and feature states. One geometric
// language built from the Match Link rings: surface cards, 2px hairlines and
// brand blue accents. They use theme tokens, so they adapt to dark mode on
// their own. 160x120 artboard, decorative (aria-hidden).
//
// Several can also draw a single cyan spark. Cyan marks AI (design system,
// sections 1 and 12), so the spark is off by default and only a page whose
// feature calls an AI model passes spark.
import { cn } from '@/lib/utils';

type ArtProps = { className?: string };
type SparkArtProps = ArtProps & {
  /** Draw the cyan AI spark. Only for features that call an AI model (Interview Prep, CV review, AI Discovery). */
  spark?: boolean;
};

function Art({ className, children }: ArtProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 160 120" className={cn('h-28 w-auto', className)} fill="none" aria-hidden="true" focusable="false">
      <circle cx="80" cy="62" r="50" className="fill-primary-soft" />
      <circle cx="28" cy="24" r="3" className="fill-primary/30" />
      <circle cx="140" cy="98" r="4" className="fill-primary/20" />
      {children}
    </svg>
  );
}

function Spark({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0-9c.7 5.3 3 7.6 8.5 8.5C3 .4.7 2.7 0 8.5-.7 2.7-3 .4-8.5-.5-3-1.4-.7-3.7 0-9Z"
      className="fill-ai"
    />
  );
}

function MiniRings({ x, y, r = 6 }: { x: number; y: number; r?: number }) {
  return (
    <g strokeWidth={r * 0.42}>
      <circle cx={x - r * 0.62} cy={y} r={r} className="stroke-ink" />
      <circle cx={x + r * 0.62} cy={y} r={r} className="stroke-primary" />
    </g>
  );
}

/** No search results. */
export function SearchArt({ className, spark = false }: SparkArtProps) {
  return (
    <Art className={className}>
      <rect x="24" y="30" width="80" height="24" rx="7" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <circle cx="37" cy="42" r="6" className="fill-surface-3" />
      <rect x="48" y="37" width="38" height="4" rx="2" className="fill-line-strong" />
      <rect x="48" y="45" width="24" height="4" rx="2" className="fill-line" />
      <rect x="34" y="62" width="80" height="24" rx="7" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <circle cx="47" cy="74" r="6" className="fill-surface-3" />
      <rect x="58" y="69" width="34" height="4" rx="2" className="fill-line-strong" />
      <rect x="58" y="77" width="20" height="4" rx="2" className="fill-line" />
      <path d="M118 84 133 99" className="stroke-ink" strokeWidth="7" strokeLinecap="round" />
      <circle cx="106" cy="71" r="19" className="fill-surface stroke-ink" strokeWidth="4.5" />
      <MiniRings x={106} y={71} r={6.5} />
      {spark && <Spark x={136} y={34} />}
    </Art>
  );
}

/** Errors, 404s and broken links: the two rings come apart. */
export function UnlinkedArt({ className }: ArtProps) {
  return (
    <Art className={className}>
      <circle cx="56" cy="64" r="21" className="stroke-ink" strokeWidth="8" />
      <circle cx="106" cy="58" r="21" className="stroke-primary" strokeWidth="8" />
      <path d="M78 34l3-7M84 38l7-4M72 33l-1-7" className="stroke-warning" strokeWidth="3" strokeLinecap="round" />
      <path d="M80 88l-2 7M86 86l6 4M74 86l-5 5" className="stroke-warning" strokeWidth="3" strokeLinecap="round" />
    </Art>
  );
}

/** Saved jobs. */
export function SavedArt({ className, spark = false }: SparkArtProps) {
  return (
    <Art className={className}>
      <rect x="50" y="22" width="66" height="80" rx="11" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <path d="M96 22v25l-8-6-8 6V22" className="fill-primary" />
      <MiniRings x={66} y={40} r={6} />
      <rect x="60" y="60" width="44" height="5" rx="2.5" className="fill-line-strong" />
      <rect x="60" y="71" width="32" height="5" rx="2.5" className="fill-line" />
      <rect x="60" y="82" width="38" height="5" rx="2.5" className="fill-line" />
      {spark && <Spark x={126} y={30} />}
    </Art>
  );
}

/** Applications tracker. */
export function ApplicationsArt({ className, spark = false }: SparkArtProps) {
  return (
    <Art className={className}>
      <rect x="26" y="34" width="34" height="60" rx="8" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <rect x="63" y="26" width="34" height="68" rx="8" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <rect x="100" y="40" width="34" height="54" rx="8" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <rect x="32" y="42" width="22" height="12" rx="3" className="fill-surface-3" />
      <rect x="32" y="58" width="22" height="12" rx="3" className="fill-surface-3" />
      <rect x="69" y="34" width="22" height="12" rx="3" className="fill-primary/80" />
      <rect x="69" y="50" width="22" height="12" rx="3" className="fill-surface-3" />
      <rect x="106" y="48" width="22" height="12" rx="3" className="fill-success" />
      <path d="M112 54l3 3 6-6" className="stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {spark && <Spark x={130} y={26} />}
    </Art>
  );
}

/** CV and cover-letter tools. */
export function DocumentArt({ className, spark = false }: SparkArtProps) {
  return (
    <Art className={className}>
      <path d="M50 20h44l18 18v62a6 6 0 0 1-6 6H50a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6Z" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <path d="M94 20v13a5 5 0 0 0 5 5h13" className="stroke-line-strong" strokeWidth="1.5" />
      <circle cx="61" cy="45" r="8" className="fill-primary-soft stroke-primary" strokeWidth="2" />
      <rect x="74" y="40" width="22" height="4" rx="2" className="fill-ink/70" />
      <rect x="74" y="48" width="14" height="4" rx="2" className="fill-line-strong" />
      <rect x="54" y="64" width="46" height="4" rx="2" className="fill-line-strong" />
      <rect x="54" y="74" width="40" height="4" rx="2" className="fill-line" />
      <rect x="54" y="84" width="44" height="4" rx="2" className="fill-line" />
      {spark && (
        <>
          <circle cx="114" cy="88" r="15" className="fill-navy dark:fill-surface-3" />
          <Spark x={114} y={88} s={0.95} />
        </>
      )}
    </Art>
  );
}

/** Interview practice. */
export function InterviewArt({ className, spark = false }: SparkArtProps) {
  return (
    <Art className={className}>
      <path d="M30 34a10 10 0 0 1 10-10h50a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H50l-12 9v-9h0a10 10 0 0 1-8-10Z" className="fill-surface stroke-line-strong" strokeWidth="1.5" />
      <rect x="42" y="36" width="40" height="4" rx="2" className="fill-line-strong" />
      <rect x="42" y="46" width="26" height="4" rx="2" className="fill-line" />
      <path d="M130 70a10 10 0 0 0-10-10H72a10 10 0 0 0-10 10v18a10 10 0 0 0 10 10h38l12 8v-8a10 10 0 0 0 8-10Z" className="fill-primary" />
      <rect x="74" y="72" width="38" height="4" rx="2" className="fill-white/90" />
      <rect x="74" y="82" width="24" height="4" rx="2" className="fill-white/60" />
      {spark && <Spark x={132} y={34} />}
    </Art>
  );
}

/** Job alerts and notifications. */
export function AlertsArt({ className, spark = false }: SparkArtProps) {
  return (
    <Art className={className}>
      <path d="M80 26c-14 0-24 10-24 24v16l-8 12h64l-8-12V50c0-14-10-24-24-24Z" className="fill-surface stroke-ink" strokeWidth="3" strokeLinejoin="round" />
      <path d="M72 84a8 8 0 0 0 16 0" className="stroke-ink" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="34" r="9" className="fill-primary" />
      <MiniRings x={80} y={56} r={6} />
      {spark && <Spark x={124} y={56} s={0.9} />}
    </Art>
  );
}
