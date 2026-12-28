// The pill on a job page that says where the listing came from.
import { Building2, Globe2, UserRoundCheck } from 'lucide-react';
import { SOURCE_TRUST, type SourceTrust } from '@/lib/source-trust';
import { Badge } from '@/components/ui/primitives';

const LOOK = {
  company: { tone: 'success', Icon: Building2 },
  feed:    { tone: 'primary', Icon: Globe2 },
  team:    { tone: 'neutral', Icon: UserRoundCheck },
} as const;

export function SourceTrustBadge({ trust }: { trust: SourceTrust }) {
  const { tone, Icon } = LOOK[trust];
  return (
    <Badge tone={tone}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {SOURCE_TRUST[trust].label}
    </Badge>
  );
}
