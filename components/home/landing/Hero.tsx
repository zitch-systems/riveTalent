import { Container } from '@/components/ui/primitives';
import { HeroSearch } from './HeroSearch';
import { TimeRings } from './TimeRings';

// Landing hero. The headline is the two halves of the logo read aloud: the
// left ring is "here", the right ring is "there".
export function Hero({ totalRoles = 0, renderedAt }: {
  /** Sum of the headline categories: a floor on the live total, shown as "N+". */
  totalRoles?: number;
  renderedAt: number;
}) {
  return (
    <section aria-labelledby="hero-title" className="overflow-hidden">
      <Container className="grid gap-y-6 pb-12 pt-5 sm:gap-y-9 sm:pt-10 md:pb-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-8 lg:pb-24 lg:pt-16">
        <div className="min-w-0 max-w-[600px]">
          <h1 id="hero-title" className="text-hero font-extrabold text-ink lg:text-[clamp(3.5rem,5vw,4.5rem)]">
            <span className="block">Live here. </span>
            <span className="block">Find work there.</span>
          </h1>
          <p className="mt-3 max-w-[44ch] text-fluid-lead leading-normal text-ink-3 sm:mt-6">
            Remote jobs from employer boards and feeds worldwide.
            {totalRoles > 0 && <>{' '}<b className="whitespace-nowrap font-semibold text-ink">{totalRoles.toLocaleString('en-US')}+ open now.</b></>}
          </p>
          <HeroSearch className="mt-[18px] sm:mt-8" />
        </div>
        <TimeRings renderedAt={renderedAt} />
      </Container>
    </section>
  );
}
