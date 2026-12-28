// Index page body for the city and industry hubs: one photo window per page
// it links to, with the local time where the page is about a place.
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { NightShade, PlaceTime } from '@/components/jobs/PlaceClock';
import { slicePhoto } from '@/components/jobs/slice-photos';
import { Container } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export function PhotoIndex({ kind, crumb, title, lead, items, nameFor }: {
  kind: 'city' | 'industry';
  crumb: string;
  title: string;
  lead: string;
  items: readonly { slug: string; label: string; blurb: string }[];
  /** The link's full name: the part before and after the label is read out, not shown. */
  nameFor: { before?: string; after?: string };
}) {
  return (
    <Container className="pb-14 pt-6 sm:pb-24 sm:pt-12">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-ink-3">
          <li><Link href="/" className="-my-1 rounded-sm py-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Home</Link></li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li><Link href="/jobs" className="-my-1 rounded-sm py-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Jobs</Link></li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="font-semibold">{crumb}</li>
        </ol>
      </nav>
      <h1 className="mt-3 text-balance text-display-1 font-extrabold text-ink sm:mt-5">{title}</h1>
      <p className="mt-3 max-w-[62ch] text-pretty text-md leading-relaxed text-ink-3 sm:mt-4 sm:text-fluid-lead">{lead}</p>

      <ul className="mt-6 grid grid-cols-2 gap-x-2.5 gap-y-2.5 sm:mt-10 sm:gap-x-5 sm:gap-y-9 lg:grid-cols-3">
        {items.map(({ slug, label, blurb }, i) => {
          const photo = slicePhoto(kind, slug);
          return (
            <li key={slug} className={cn(items.length % 2 === 1 && 'first:col-span-2 lg:first:col-span-1')}>
              <Link
                href={`/jobs/${kind}/${slug}`}
                className="group block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                <span
                  className={cn('relative block overflow-hidden rounded-md bg-navy sm:aspect-[4/3] sm:rounded-lg', items.length % 2 === 1 && i === 0 ? 'aspect-[16/10]' : 'aspect-[4/5]')}
                  style={photo && { backgroundColor: photo.tint }}
                >
                  {photo && (
                    <Image
                      src={photo.src}
                      alt=""
                      fill
                      loading={i < 3 ? 'eager' : 'lazy'}
                      sizes="(min-width: 1200px) 365px, (min-width: 1024px) 30vw, 46vw"
                      className={cn('object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none', photo.position)}
                    />
                  )}
                  {photo?.clock && <NightShade timeZone={photo.clock.timeZone} />}
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#070e1c]/90 via-[#070e1c]/35 via-45% to-transparent to-75%" />
                  <span className="absolute inset-x-0 bottom-0 p-3.5 text-white sm:p-5">
                    <h2 className="text-lg font-bold leading-tight tracking-[-0.02em] sm:text-xl">
                      {nameFor.before && <span className="sr-only">{nameFor.before} </span>}
                      {label}
                      {nameFor.after && <span className="sr-only"> {nameFor.after}</span>}
                    </h2>
                    {photo?.clock && <p className="tabular mt-0.5 text-sm text-white/85"><PlaceTime timeZone={photo.clock.timeZone} /></p>}
                  </span>
                </span>
                <p className="mt-3 hidden max-w-[42ch] text-base leading-relaxed text-ink-3 sm:block">{blurb}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
