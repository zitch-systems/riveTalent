// components/jobs/SourceTrustBadge.tsx
//
// Tiny pill rendering the source-trust tier (Direct ATS / External feed /
// Unverified). Server-renderable; no client state. Tooltip via `title=`
// so it works without JS — full description on hover.
import { CheckCircle2, Globe2, AlertTriangle } from 'lucide-react';
import { getSourceTrust, describeSourceTrust } from '@/lib/source-trust';
import { Badge } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

const TONES = {
  green: 'success',
  blue: 'primary',
  stone: 'neutral',
} as const;

export function SourceTrustBadge({
  source,
  size = 'md',
  className,
}: {
  source: string | null | undefined;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const trust = getSourceTrust(source);
  const meta  = describeSourceTrust(trust);

  const Icon = trust === 'verified'   ? CheckCircle2
             : trust === 'aggregator' ? Globe2
             : AlertTriangle;

  return (
    <Badge
      title={meta.tooltip}
      tone={TONES[meta.tone]}
      size={size}
      className={cn('cursor-help', className)}
    >
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} aria-hidden="true" />
      {meta.label}
    </Badge>
  );
}
