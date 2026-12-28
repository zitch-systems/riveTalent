// app/jobs/loading.tsx — route-level loading skeleton.
//
// /jobs is a server component running a cold FTS / count over the jobs
// table that can take a few seconds; with maxDuration=30 and no loading
// UI the route streamed nothing until the fetch resolved (blank screen on
// a cold hit). This skeleton mirrors the search hero, filter panel and
// card grid so the shell paints instantly.
import { Container, Skeleton } from '@/components/ui/primitives';

export default function JobsLoading() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading jobs…</span>

      <section className="relative isolate overflow-hidden border-b border-line">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-mist via-canvas to-canvas dark:from-night-900 dark:via-canvas" />
        <Container size="wide" className="pb-8 pt-6 sm:pb-10 sm:pt-10">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-6 h-3 w-24" />
          <Skeleton className="mt-4 h-9 w-full max-w-md" />
          <Skeleton className="mt-3 h-4 w-full max-w-xl" />
          <div className="mt-6 rounded-xl border border-line bg-surface p-3 shadow-raised sm:mt-8 sm:p-4">
            <Skeleton className="h-11 w-full rounded-[12px] sm:w-[420px]" />
            <div className="mt-3 flex flex-col gap-2 md:flex-row">
              <Skeleton className="h-12 flex-1 rounded-[12px]" />
              <div className="grid grid-cols-2 gap-2 md:flex">
                <Skeleton className="h-12 rounded-[12px] md:w-[168px]" />
                <Skeleton className="h-12 rounded-[12px] md:w-28" />
              </div>
            </div>
          </div>
          <div className="mt-4 flex gap-2 overflow-hidden">
            {Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-11 w-24 shrink-0 rounded-full sm:h-9" />)}
          </div>
        </Container>
      </section>

      <Container size="wide" className="py-8 sm:py-10">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="mt-2 h-4 w-32" />
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-line bg-surface p-5 shadow-card">
              <div className="flex items-start gap-3.5">
                <Skeleton className="h-11 w-11 shrink-0 rounded-[12px]" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="mt-2 h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="mt-5 h-3 w-1/2" />
              <div className="mt-3 flex gap-1.5">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <div className="mt-5 flex items-end justify-between border-t border-line pt-4">
                <div className="flex-1">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="mt-2 h-3 w-16" />
                </div>
                <Skeleton className="h-9 w-24 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </div>
  );
}
