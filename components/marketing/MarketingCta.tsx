// Closing scene for marketing and content pages, by day or, in dark mode, by
// night. Below xl the copy sits on the photo's sky colour and the photo fades
// in underneath, so copy of any length stays clear of the picture; from xl the
// photo fills the section and the copy sits in its sky. Same idea as the
// landing page's CtaBand (components/home/landing/CtaBand.tsx) with other
// views. Both photos are lazy and the other theme's is display: none, so only
// one is ever fetched. Server-safe.
import { useId, type ReactNode } from 'react';
import Link from 'next/link';
import Image, { type StaticImageData } from 'next/image';
import lagosDusk from '@/public/images/scenes/lagos-dusk.jpg';
import lagosRiver from '@/public/images/scenes/lagos-river.jpg';
import rooftop from '@/public/images/scenes/rooftop.jpg';
import rooftopNight from '@/public/images/scenes/rooftop-night.jpg';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

type View = { src: StaticImageData; position: string; shade?: string };

const SCENES: Record<'rooftop' | 'lagos', { sky: string; day: View; night: View }> = {
  rooftop: {
    sky: 'bg-[#b7c2e2] dark:bg-[#08212b]',
    day: { src: rooftop, position: 'object-[34%_100%] xl:object-top' },
    night: {
      src: rooftopNight,
      position: 'object-[52%_100%] xl:object-top',
      // The skyline is lit, so the copy's side gets a shade of the night sky.
      shade: 'xl:bg-[linear-gradient(100deg,rgb(6_22_32/0.88)_14%,rgb(6_22_32/0.74)_40%,rgb(6_22_32/0)_68%)]',
    },
  },
  lagos: {
    sky: 'bg-[#d3d1cd] dark:bg-[#38326f]',
    day: { src: lagosRiver, position: 'object-[62%_100%] xl:object-top' },
    night: { src: lagosDusk, position: 'object-[42%_100%] xl:object-[50%_22%]' },
  },
};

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
  const { sky, day, night } = SCENES[scene];
  return (
    <section aria-labelledby={id} className={cn('relative isolate overflow-hidden text-navy xl:min-h-[max(640px,48vw)] dark:text-white', sky, className)}>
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
      {[{ ...day, theme: 'dark:hidden' }, { ...night, theme: 'hidden dark:block' }].map(({ src, position, shade, theme }) => (
        <div key={theme} aria-hidden="true" className={cn('relative -z-10 -mt-24 h-[420px] [mask-image:linear-gradient(to_bottom,transparent,#000_34%)] sm:-mt-28 sm:h-[540px] xl:absolute xl:inset-0 xl:mt-0 xl:h-auto xl:[mask-image:none]', theme)}>
          <Image src={src} alt="" placeholder="blur" fill sizes="(min-width: 1024px) 100vw, 190vw" className={cn('object-cover', position)} />
          {shade && <div className={cn('absolute inset-0', shade)} />}
        </div>
      ))}
    </section>
  );
}
