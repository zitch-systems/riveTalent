// Closing scene for marketing and content pages. The copy sits in the photo's
// sky and the section colour is that sky, so on phones it can run taller than
// the picture; dusk in dark mode. Same idea as the landing page's CtaBand
// (components/home/landing/CtaBand.tsx) with another view. Server-safe.
import { useId, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import rooftop from '@/public/images/scenes/rooftop.jpg';
import lagosRiver from '@/public/images/scenes/lagos-river.jpg';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const SCENES = {
  rooftop: { src: rooftop, sky: 'bg-[#b7c2e2] dark:bg-[#26366a]', position: 'object-[34%_100%] lg:object-top' },
  lagos: { src: lagosRiver, sky: 'bg-[#d3d1cd] dark:bg-[#2a3659]', position: 'object-[62%_100%] lg:object-top' },
} as const;

export function MarketingCta({
  title,
  description,
  actions,
  scene = 'rooftop',
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Defaults to "Create free account" and "Browse jobs". */
  actions?: ReactNode;
  scene?: keyof typeof SCENES;
  className?: string;
}) {
  const id = useId();
  const { src, sky, position } = SCENES[scene];
  return (
    <section aria-labelledby={id} className={cn('relative isolate min-h-[600px] overflow-hidden text-navy sm:min-h-[680px] lg:min-h-[max(640px,48vw)] dark:text-white', sky, className)}>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[460px] [mask-image:linear-gradient(to_bottom,transparent,#000_34%)] sm:h-[600px] lg:h-full lg:[mask-image:none]">
        <Image src={src} alt="" placeholder="blur" fill sizes="(min-width: 1024px) 100vw, 190vw" className={cn('object-cover', position)} />
        <div className="absolute inset-0 hidden bg-[#3c4f86] mix-blend-multiply dark:block" />
      </div>
      <Container className="pt-14 sm:pt-20">
        <h2 id={id} className="max-w-[16ch] text-balance text-display-1 font-extrabold lg:max-w-[18ch]">{title}</h2>
        {description && <p className="mt-4 max-w-[44ch] text-pretty text-fluid-lead text-navy/85 dark:text-white/85">{description}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {actions ?? (
            <>
              <Link href="/register" className={buttonVariants({ size: 'lg' })}>Create free account</Link>
              <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Browse jobs</Link>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
