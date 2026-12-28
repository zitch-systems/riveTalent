'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CompanyLogoProps {
  src?: string | null;
  company: string;
  size: number;
  className?: string;
  /** Hide from assistive tech when the company name is already shown next to it. */
  decorative?: boolean;
}

/**
 * Render an externally hosted company mark without routing it through Next's
 * image proxy. With no usable logo (none supplied, not https, failed to load,
 * or the employer is masked) it shows a neutral tile with a building icon
 * rather than initials, so nothing about the employer is implied.
 */
export function CompanyLogo({ src, company, size, className, decorative = false }: CompanyLogoProps) {
  const [failed, setFailed] = useState(false);
  const imageUrl = typeof src === 'string' && /^https:\/\//i.test(src) ? src : undefined;
  const showImage = !!imageUrl && !failed;
  const iconSize = Math.round(Math.min(28, Math.max(16, size * 0.42)));

  return (
    <div
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${company} logo` })}
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-[12px] ring-1 ring-inset ring-line',
        showImage ? 'bg-white p-[12%]' : 'bg-surface-2 text-ink-4',
        className,
      )}
      style={{ width: size, height: size }}
    >
      {showImage ? (
        <Image src={imageUrl} alt={`${company} logo`} width={size} height={size} unoptimized className="h-full w-full object-contain" onError={() => setFailed(true)} />
      ) : (
        <Building2 aria-hidden="true" strokeWidth={1.8} style={{ width: iconSize, height: iconSize }} />
      )}
    </div>
  );
}
