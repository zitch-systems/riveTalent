// Locked-content page for the Pro-only sections (the employer directory and
// employer profiles). Purely presentational: the plan check stays in the page.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';
import glassCorner from '@/public/images/scenes/glass-corner.jpg';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from './MarketingHero';

export function ProGate({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <MarketingHero
      label={<span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4" aria-hidden="true" /> Included with Pro</span>}
      title={title}
      lead={children}
      image={glassCorner}
      imageClassName="object-[60%_40%]"
      actions={
        <>
          <Link href="/pricing" className={buttonVariants({ size: 'lg' })}>View Pro plans</Link>
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Browse jobs</Link>
        </>
      }
      className="pb-14 lg:pb-0"
    />
  );
}
