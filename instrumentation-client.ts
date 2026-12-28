// Runs in the browser before the app starts. Next.js calls this hook at the
// start of every route change; components/layout/RouteProgress.tsx listens.
import { NAVIGATION_EVENT } from '@/lib/navigation-event';

export function onRouterTransitionStart(url: string) {
  window.dispatchEvent(new CustomEvent(NAVIGATION_EVENT, { detail: url }));
}
