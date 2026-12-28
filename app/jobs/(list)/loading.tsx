// app/jobs/(list)/loading.tsx — route-level loading skeleton.
//
// /jobs is a server component running a cold FTS / count over the jobs
// table that can take a few seconds; with maxDuration=30 and no loading
// UI the route streamed nothing until the fetch resolved (blank screen on
// a cold hit). This skeleton mirrors the photo header, search field, tabs
// and results so the shell paints instantly and nothing jumps.
import { Container, Skeleton } from '@/components/ui/primitives';

export default function JobsLoading() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading jobs…</span>

      <div className="h-[132px] bg-[#847664] bg-gradient-to-t from-[rgb(10_20_40/0.66)] to-[rgb(10_20_40/0.1)] sm:h-[270px] sm:bg-gradient-to-r sm:from-[rgb(10_20_40/0.86)] lg:h-[299px]" />
      <Container className="-mt-[31px]">
        <div className="h-[62px] rounded-full border border-line bg-surface shadow-raised lg:max-w-[880px]" />
        <div className="mt-3 flex h-12 items-center gap-5 overflow-hidden border-b border-line sm:mt-6">
          {['w-14', 'w-14', 'w-20', 'w-12', 'w-14'].map((w, i) => <Skeleton key={i} className={`h-4 shrink-0 ${w}`} />)}
        </div>
        <div className="mt-4 flex gap-2 overflow-hidden sm:mt-6">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-11 w-28 shrink-0 rounded-full sm:h-10" />)}
        </div>
      </Container>

      <Container className="pb-12 pt-6 sm:pt-11">
        <Skeleton className="h-6 w-44 sm:h-8" />
        <div className="mt-3 max-md:divide-y max-md:divide-line sm:mt-6 md:grid md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="py-5 md:rounded-xl md:border md:border-line md:bg-surface md:p-6 md:shadow-card">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="mt-3 h-5 w-4/5" />
              <Skeleton className="mt-3 h-3.5 w-1/2" />
              <Skeleton className="mt-6 h-4 w-2/5" />
            </div>
          ))}
        </div>
      </Container>
    </div>
  );
}
