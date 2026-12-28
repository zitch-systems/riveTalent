const DEFAULT_TIMEOUT_MS = 10_000;

// supabase-js sends functions and storage through this fetch too. Functions wait
// up to 25 s on their own upstream call, and photo uploads are slow on mobile data.
function defaultTimeoutMs(input: RequestInfo | URL): number {
  const url = typeof input === 'string' ? input : 'url' in input ? input.url : String(input);
  if (url.includes('/functions/v1/')) return 45_000;
  if (url.includes('/storage/v1/object')) return 60_000;
  return DEFAULT_TIMEOUT_MS;
}

/** Fetch with a real AbortController deadline while preserving caller aborts. */
export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init?: RequestInit,
  timeoutMs = defaultTimeoutMs(input),
): Promise<Response> {
  const controller = new AbortController();
  const callerSignal = init?.signal;
  const abort = () => controller.abort();

  if (callerSignal?.aborted) abort();
  else callerSignal?.addEventListener('abort', abort, { once: true });

  const timer = setTimeout(abort, timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener('abort', abort);
  }
}
