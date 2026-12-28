import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';
import { SeaScene } from './SeaScene';

// Closing scene: a desk by the sea with real waves behind it, or in dark mode a
// terrace after sunset. The copy sits in the photo's sky; by day the section
// colour is that sky, so on phones it can run taller than the picture.
export function CtaBand() {
  return (
    <section aria-labelledby="start-title" className="relative isolate min-h-[620px] overflow-hidden bg-[#cfe6fc] text-navy sm:min-h-[800px] lg:min-h-[740px] dark:bg-[#152a45] dark:text-white">
      <Container className="pb-20 pt-14 sm:pt-20">
        <h2 id="start-title" className="text-hero font-extrabold">
          <span className="block lg:inline">Keep the view. </span>
          <span className="block lg:inline">Change the job.</span>
        </h2>
        <p className="mt-4 max-w-[48ch] text-balance text-base leading-relaxed text-navy/85 sm:text-lg dark:text-white/85">
          Create a free account to save roles, use the career tools and send {FREE_TRIAL_APPLICATIONS}&nbsp;free applications in your first {FREE_TRIAL_DAYS} days.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/register" className={buttonVariants({ size: 'lg' })}>Create free account</Link>
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Browse jobs</Link>
        </div>
      </Container>
      <SeaScene />
    </section>
  );
}
