// app/jobs/[id]/loading.tsx — route-level loading skeleton.
//
// The detail route renders dynamically (plan check reads cookies). On a
// data-cache miss — or for signed-in users, whose plan resolution always
// runs per-request — nothing streamed until the fetches resolved, leaving
// a blank viewport. This shell uses the page's own grid (photo header, key
// facts, apply panel, text), so the route paints at once and nothing jumps
// when the job streams in.
import { Container, Skeleton } from '@/components/ui/primitives';

// Text-shaped bars for the navy photo band: the page's skeleton tones are
// made for the canvas.
const onPhoto = 'rounded-sm bg-white/20 lg:hidden';

export default function JobDetailLoading() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading job details…</span>

      <Container className="pb-12 sm:pb-20">
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-14 xl:gap-x-20">
          <div className="-mx-5 flex min-h-[236px] flex-col justify-end bg-navy px-5 pb-5 pt-20 sm:-mx-6 sm:min-h-[300px] sm:px-6 sm:pb-7 lg:mx-0 lg:min-h-0 lg:bg-transparent lg:px-0 lg:pb-8 lg:pt-10">
            <div className={`${onPhoto} h-4 w-40`} />
            <div className={`${onPhoto} mt-3 h-8 w-4/5 max-w-lg`} />
            <div className={`${onPhoto} mt-3 h-4 w-56`} />
            <Skeleton className="hidden h-4 w-48 lg:block" />
            <Skeleton className="mt-6 hidden h-11 w-4/5 lg:block" />
            <Skeleton className="mt-4 hidden h-5 w-56 lg:block" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:border-t lg:border-line">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="min-h-[71px] border-b border-line py-3 pr-4 lg:min-h-[79px] lg:py-4">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="mt-3 h-4 w-3/5" />
              </div>
            ))}
          </div>

          <div className="pt-5 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:mt-10 lg:self-start lg:pt-0">
            <div className="hidden h-[170px] rounded-t-xl bg-navy lg:block" />
            <div className="lg:rounded-b-xl lg:border lg:border-t-0 lg:border-line lg:bg-surface lg:p-6 lg:shadow-card">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="mx-auto mt-4 h-3.5 w-3/4" />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Skeleton className="h-11 rounded-md" />
                <Skeleton className="h-11 rounded-md" />
              </div>
            </div>
          </div>

          <div className="min-w-0 pt-7 lg:col-start-1 lg:pt-9">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="mt-3 h-4 w-full max-w-xl" />
            <Skeleton className="mt-2.5 h-4 w-2/3" />
            <Skeleton className="mt-10 h-7 w-48 sm:mt-12" />
            <div className="mt-5 space-y-3">
              {['w-full', 'w-full', 'w-5/6', 'w-full', 'w-3/4', 'w-full', 'w-2/3'].map((w, i) => <Skeleton key={i} className={`h-4 ${w}`} />)}
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
