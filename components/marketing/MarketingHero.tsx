// Page opener shared by the marketing and content pages. With a photo it is a
// full-bleed scene: on phones the title sits on the picture and the rest of
// the copy follows on the page, on desktop the whole block sits on the photo.
// Without one it is a plain heading on the canvas. Server-safe: no hooks.
import Link from 'next/link';
import Image, { type StaticImageData } from 'next/image';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export function BackLink({ href, children, onPhoto, className }: { href: string; children: ReactNode; onPhoto?: boolean; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex min-h-[44px] items-center gap-1.5 rounded-md text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 sm:min-h-[36px]',
        onPhoto ? 'text-white/90 hover:text-white focus-visible:ring-white' : 'text-ink-3 hover:text-ink focus-visible:ring-primary',
        className,
      )}
    >
      <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
      {children}
    </Link>
  );
}

export function MarketingHero({
  label,
  back,
  title,
  lead,
  actions,
  children,
  image,
  imageClassName,
  size = 'lg',
  narrow = false,
  className,
  containerClassName,
}: {
  /** The article's category. Only for information the title does not carry. */
  label?: ReactNode;
  back?: { href: string; label: ReactNode };
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  /** Shown under the scene, on the page background. */
  children?: ReactNode;
  /** Scene from public/images/scenes or public/images/cities. Decorative, so it has no alt text. */
  image?: StaticImageData;
  /** Usually an object-position, to keep the subject in the phone crop. */
  imageClassName?: string;
  /** lg: display-1 title for hub pages. md: display-2 for articles and detail pages. */
  size?: 'lg' | 'md';
  /** Use the narrow (max-w-3xl) column, for articles. */
  narrow?: boolean;
  className?: string;
  /** Extra classes for the inner Container, e.g. a custom max width to line up with the body. */
  containerClassName?: string;
}) {
  const column = narrow ? 'narrow' : 'default';
  const heading = (
    <>
      {back && <BackLink href={back.href} onPhoto={!!image} className="-ml-0.5 mb-2">{back.label}</BackLink>}
      {label && <p className={cn('mb-2 text-sm font-semibold', image ? 'text-white/90' : 'text-primary-ink')}>{label}</p>}
      <h1 className={cn('max-w-[20ch] text-balance font-extrabold', size === 'lg' ? 'text-display-1' : 'max-w-[24ch] text-display-2', !image && 'text-ink')}>
        {title}
      </h1>
    </>
  );

  if (!image) {
    return (
      <section className={className}>
        <Container size={column} className={cn('pb-9 pt-7 sm:pb-14 sm:pt-14', containerClassName)}>
          {heading}
          {lead && <p className="mt-4 max-w-[60ch] text-pretty text-fluid-lead text-ink-3 sm:mt-5">{lead}</p>}
          {actions && <div className="mt-6 flex flex-wrap gap-3 sm:mt-8">{actions}</div>}
          {children}
        </Container>
      </section>
    );
  }

  const below = lead || actions;
  return (
    <section className={className}>
      <div className="relative isolate lg:flex lg:min-h-[460px] lg:flex-col lg:justify-center lg:py-16">
        <div className="relative lg:static">
          <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden bg-navy">
            <Image
              src={image}
              alt=""
              placeholder="blur"
              fill
              loading="eager"
              fetchPriority="high"
              sizes="(min-width: 640px) 100vw, 120vw"
              className={cn('object-cover', imageClassName)}
            />
            <div
              className={cn(
                'absolute inset-0 bg-[linear-gradient(to_top,rgb(10_20_40/0.94),rgb(10_20_40/0.72)_30%,rgb(10_20_40/0.42)_58%,rgb(10_20_40/0)_88%)]',
                // The narrow column sits nearer the middle, so its shade reaches further.
                narrow
                  ? 'lg:bg-[linear-gradient(to_right,rgb(10_20_40/0.92),rgb(10_20_40/0.82)_60%,rgb(10_20_40/0.42)_80%,rgb(10_20_40/0.08))]'
                  : 'lg:bg-[linear-gradient(to_right,rgb(10_20_40/0.95),rgb(10_20_40/0.78)_45%,rgb(10_20_40/0.34)_70%,rgb(10_20_40/0.04))]',
              )}
            />
          </div>
          <Container size={column} className={cn('flex min-h-[300px] flex-col items-start justify-end pb-6 pt-24 text-white sm:min-h-[340px] sm:pb-9 lg:block lg:min-h-0 lg:pb-0 lg:pt-0', containerClassName)}>
            {heading}
          </Container>
        </div>
        {below && (
          <Container size={column} className={cn('pt-5 sm:pt-7 lg:pt-5', containerClassName)}>
            {lead && <p className="max-w-[56ch] text-pretty text-fluid-lead text-ink-2 lg:max-w-[48ch] lg:text-white/90">{lead}</p>}
            {actions && <div className="mt-5 flex flex-wrap gap-3 lg:mt-7">{actions}</div>}
          </Container>
        )}
      </div>
      {children && <Container size={column} className={containerClassName}>{children}</Container>}
    </section>
  );
}
