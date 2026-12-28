import Link from 'next/link';
import Image from 'next/image';
import eveningTerrace from '@/public/images/scenes/evening-terrace.jpg';
import seaDesk from '@/public/images/scenes/sea-desk.jpg';
import { Container } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';

// Closing scene: a desk by the sea, or in dark mode a terrace after sunset.
// The copy sits in the photo's sky; by day the section colour is that sky, so
// on phones it can run taller than the picture. Both photos are lazy and the
// other theme's is display: none, so only one is ever fetched.
export function CtaBand() {
  return (
    <section aria-labelledby="start-title" className="relative isolate min-h-[620px] overflow-hidden bg-[#cfe6fc] text-navy sm:min-h-[800px] lg:min-h-[740px] dark:bg-[#152a45] dark:text-white">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 top-20 -z-10 [mask-image:linear-gradient(to_bottom,transparent,#000_30%)] lg:top-0 lg:[mask-image:none] dark:hidden">
        <Image src={seaDesk} alt="" placeholder="blur" fill sizes="(min-width: 1024px) 100vw, 240vw" className="object-cover object-[47%_30%]" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 -z-10 hidden dark:block">
        <Image src={eveningTerrace} alt="" placeholder="blur" fill sizes="(min-width: 640px) 100vw, 140vw" className="object-cover object-[50%_56%]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(7_14_28/0.5),rgb(7_14_28/0.12)_60%,rgb(7_14_28/0))]" />
      </div>
      <Container className="pt-14 sm:pt-20">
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
    </section>
  );
}
