// Frame for the sign-in, sign-up and password screens. On phones the title
// sits on a photo of Lagos and the form is a sheet drawn up over its lower
// edge; from md the photo is a window beside the form, with the time it is
// there now. The site header renders above this, so there is no brand bar.
//
// No hooks: safe in server and client components.
import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { NightShade, PlaceTime } from '@/components/jobs/PlaceClock';
import { Container } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';
import lagoon from '@/public/images/scenes/lagos-lagoon.jpg';
import river from '@/public/images/scenes/lagos-river.jpg';

const PHOTOS = {
  river: { src: river, className: 'scale-[1.35] origin-[72%_62%] object-[50%_70%] md:scale-100 md:object-[70%_50%]' },
  lagoon: { src: lagoon, className: 'origin-top-left scale-[1.32] object-[50%_0%] md:scale-100 md:object-[53%_50%]' },
};
const TIME_ZONE = 'Africa/Lagos';

/** Links in `lead`: white on the photo on phones, blue beside it from md. */
export const authLeadLink =
  'font-semibold text-white underline decoration-white/50 decoration-2 underline-offset-4 hover:decoration-white md:text-primary-ink md:decoration-primary/30 md:hover:decoration-primary';

export function AuthScreen({ photo = 'river', title, lead, children }: {
  photo?: keyof typeof PHOTOS;
  title: ReactNode;
  /** One or two short lines under the title. */
  lead?: ReactNode;
  /** The form. It comes straight after the title in the DOM. */
  children: ReactNode;
}) {
  const { src, className } = PHOTOS[photo];
  return (
    <Container className="md:pb-20 lg:pb-28">
      <div className="grid md:grid-cols-2 md:grid-rows-[auto_1fr] md:gap-x-10 md:pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-x-20 lg:pt-10">
        <div className="relative -mx-5 overflow-hidden bg-navy [grid-area:1/1] sm:-mx-6 md:mx-0 md:min-h-[620px] md:rounded-xl md:[grid-area:1/2/3/3] lg:min-h-[680px]">
          <Image
            src={src}
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            placeholder="blur"
            sizes="(min-width: 768px) 1100px, 110vw"
            className={cn('object-cover', className)}
          />
          {/* The phone band shows no time, so it keeps the photo's own light. */}
          <NightShade timeZone={TIME_ZONE} className="max-md:hidden" />
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_20_40/0.86),rgb(10_20_40/0.6)_45%,rgb(10_20_40/0.02)_92%)] md:bg-[linear-gradient(to_top,rgb(10_20_40/0.72),rgb(10_20_40/0)_32%)]" />
          <p className="tabular absolute bottom-5 left-6 hidden text-base font-semibold text-white md:block">
            <PlaceTime timeZone={TIME_ZONE} place="Lagos" />
          </p>
        </div>

        <header className="relative pb-12 pt-24 text-white [grid-area:1/1] md:max-w-[420px] md:pb-0 md:pt-6 md:text-ink">
          <h1 className="text-balance text-display-2 font-extrabold">{title}</h1>
          {lead && <div className="mt-2 text-md leading-relaxed text-white/90 md:mt-3 md:text-ink-3">{lead}</div>}
        </header>

        <div className="relative -mx-5 -mt-6 rounded-t-xl bg-canvas px-5 pb-12 pt-6 sm:-mx-6 sm:px-6 md:m-0 md:max-w-[420px] md:rounded-none md:p-0 md:pt-7 md:[grid-area:2/1]">
          {children}
        </div>
      </div>
    </Container>
  );
}

/** The way back from the password screens. */
export function BackToLogin() {
  return (
    <Link href="/login" className="mt-4 inline-flex min-h-11 items-center text-base font-semibold text-primary-ink underline decoration-primary/30 decoration-2 underline-offset-4 hover:decoration-primary">
      Back to login
    </Link>
  );
}
