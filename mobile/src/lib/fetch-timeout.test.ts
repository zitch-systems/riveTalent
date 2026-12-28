import { fetchWithTimeout } from './fetch-timeout';

describe('fetchWithTimeout', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.useRealTimers();
  });

  it('aborts the underlying request at the deadline', async () => {
    jest.useFakeTimers();
    let requestSignal: AbortSignal | undefined;
    globalThis.fetch = jest.fn((_input, init) => {
      requestSignal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        requestSignal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    }) as typeof fetch;

    const result = fetchWithTimeout('https://example.test', undefined, 100);
    const rejected = expect(result).rejects.toThrow('aborted');
    await jest.advanceTimersByTimeAsync(100);
    await rejected;
    expect(requestSignal?.aborted).toBe(true);
  });

  it('preserves an external abort signal', async () => {
    const external = new AbortController();
    globalThis.fetch = jest.fn((_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('caller aborted')), { once: true });
      }),
    ) as typeof fetch;

    const result = fetchWithTimeout('https://example.test', { signal: external.signal });
    const rejected = expect(result).rejects.toThrow('caller aborted');
    external.abort();
    await rejected;
  });

  async function abortTime(url: string, timeoutMs?: number): Promise<number> {
    jest.useFakeTimers();
    let signal: AbortSignal | undefined;
    globalThis.fetch = jest.fn((_input, init) => {
      signal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    }) as typeof fetch;
    const rejected = expect(fetchWithTimeout(url, undefined, timeoutMs)).rejects.toThrow('aborted');
    let elapsed = 0;
    while (!signal?.aborted && elapsed < 120_000) {
      await jest.advanceTimersByTimeAsync(1_000);
      elapsed += 1_000;
    }
    await rejected;
    return elapsed;
  }

  it.each([
    ['an edge function', 'https://ref.supabase.co/functions/v1/ai-cv-review', 45_000],
    ['a storage upload', 'https://ref.supabase.co/storage/v1/object/avatars/u/me.jpg', 60_000],
    ['a table read', 'https://ref.supabase.co/rest/v1/profiles?select=id', 10_000],
    ['an auth call', 'https://ref.supabase.co/auth/v1/token', 10_000],
  ])('gives %s its own deadline', async (_label, url, expected) => {
    await expect(abortTime(url)).resolves.toBe(expected);
  });

  it('lets an explicit timeout win over the default for the path', async () => {
    await expect(abortTime('https://ref.supabase.co/functions/v1/ai-cv-review', 2_000)).resolves.toBe(2_000);
  });
});
