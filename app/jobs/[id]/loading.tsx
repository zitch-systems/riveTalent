// app/jobs/[id]/loading.tsx — route-level loading skeleton.
//
// The detail route renders dynamically (plan check reads cookies). On a
// data-cache miss — or for signed-in users, whose plan resolution always
// runs per-request — nothing streamed until the fetches resolved, leaving
// a blank viewport. This shell mirrors the detail layout (header band with
// key facts + content column with the apply card on the right) so the
// route paints immediately while the job body streams in.
import { Container, Skeleton } from '@/components/ui/primitives';

export default function JobDetailLoading() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading job details…</span>

      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
        <Container className="pb-8 pt-6 sm:pb-10 sm:pt-8">
          <Skeleton className="h-4 w-48" />
          <div className="mt-6 flex items-start gap-4">
            <Skeleton className="hidden h-[60px] w-[60px] shrink-0 rounded-[12px] xs:block" />
            <div className="flex-1">
              <div className="flex gap-1.5">
                <Skeleton className="h-6 w-24 rounded-full" />
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
              <Skeleton className="mt-4 h-8 w-full max-w-lg" />
              <Skeleton className="mt-3 h-4 w-56" />
            </div>
          </div>
          <div className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[76px] rounded-md" />)}
          </div>
        </Container>
      </section>

      <Container className="py-8 sm:py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10 xl:gap-14">
          <div className="space-y-4 lg:col-start-2 lg:row-start-1">
            <div className="rounded-lg border border-line bg-surface p-5 shadow-card">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="mt-3 h-3 w-3/4" />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Skeleton className="h-11 rounded-md" />
                <Skeleton className="h-11 rounded-md" />
              </div>
            </div>
          </div>
          <div className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-1">
            <Skeleton className="h-20 w-full rounded-lg" />
            <Skeleton className="mt-6 h-6 w-44" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="mt-6 h-6 w-36" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </Container>
    </div>
  );
}
