// Closing call to action for marketing and content pages, styled like the
// landing page's CtaBand (components/home/landing/CtaBand.tsx): a navy panel
// over the Lagos skyline with the brand mark as a watermark. Server-safe.
import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import lagosImg from '@/public/images/lagos-skyline.jpg';
import { Container } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export function MarketingCta({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Defaults to "Create free account" and "Browse jobs". */
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('px-4 pb-20 sm:px-6 sm:pb-28', className)}>
      <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-xl bg-navy text-white shadow-float">
        <Image
          src={lagosImg}
          alt=""
          placeholder="blur"
          sizes="(min-width: 1280px) 1240px, 100vw"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/40" />
        <LogoMark
          tone="dark"
          title=""
          className="pointer-events-none absolute -right-16 top-1/2 h-[320px] w-auto -translate-y-1/2 opacity-[0.08]"
        />
        <Container className="relative py-14 sm:py-20">
          <div className="max-w-2xl">
            <h2 className="text-balance text-display-2 font-extrabold">{title}</h2>
            {description && <p className="mt-5 max-w-xl text-fluid-lead text-white/75">{description}</p>}
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {actions ?? (
                <>
                  <Link href="/register" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
                    Create free account <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link href="/jobs" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
                    Browse jobs
                  </Link>
                </>
              )}
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
