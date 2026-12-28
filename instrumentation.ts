// Next.js calls this for every server error that no page or route handled, so
// those reach the log, and ERROR_REPORT_URL, like the ones we log ourselves.
import type { Instrumentation } from 'next';

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  // Next.js also loads this file with the middleware, in the edge runtime,
  // where lib/log.ts can't load. Importing it at the top fails every request.
  if (process.env.NEXT_RUNTIME !== 'edge') {
    const { logError } = await import('@/lib/log');
    logError({
      event:  'request.unhandled',
      error:  error instanceof Error ? error.message : String(error),
      digest: (error as { digest?: string } | null)?.digest,
      method: request.method,
      path:   request.path.split('?')[0], // a query can hold a sign-in code
      route:  context.routePath,
      source: context.renderSource ?? context.routeType,
    });
  }
};
