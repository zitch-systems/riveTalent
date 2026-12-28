import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import lagosImg from '@/public/images/lagos-skyline.jpg';
import { Container } from '@/components/ui/primitives';
import { LogoMark } from '@/components/brand/Logo';
import { buttonVariants } from '@/components/ui/Button';
import { FREE_TRIAL_APPLICATIONS, FREE_TRIAL_DAYS } from '@/lib/plan-display';

export function CtaBand() {
  return (
    <section className="px-4 pb-20 sm:px-6 sm:pb-28">
      <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-xl bg-navy text-white shadow-float">
        <Image src={lagosImg} alt="" placeholder="blur" sizes="(min-width: 1280px) 1240px, 100vw" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/40" />
        <LogoMark tone="dark" title="" className="pointer-events-none absolute -right-16 top-1/2 h-[320px] w-auto -translate-y-1/2 opacity-[0.08]" />
        <Container className="relative py-16 sm:py-20">
          <div className="max-w-2xl">
            <h2 className="text-display-2 font-extrabold">Your next role could already be posted.</h2>
            <p className="mt-5 max-w-xl text-fluid-lead text-white/75">
              Create a free account to save roles, use the career tools and make {FREE_TRIAL_APPLICATIONS} free applications in your first {FREE_TRIAL_DAYS} days. Upgrade only when you need more.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/register" className={buttonVariants({ variant: 'primary', size: 'xl' })}>
                Create free account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/jobs" className={buttonVariants({ variant: 'outline-light', size: 'xl' })}>
                Browse jobs
              </Link>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}
