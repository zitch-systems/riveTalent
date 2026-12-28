interface QuotaClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }>;
}

/** Share the web allowance across mobile function instances; fail closed. */
export async function requireAiQuota(client: QuotaClient, userId: string, feature: 'cv' | 'prep' | 'cover'): Promise<Response | null> {
  try {
    const { data, error } = await client.rpc('consume_rate_limit', {
      p_key: `ai:${feature}:${userId}`,
      p_limit: 20,
      p_window_ms: 86_400_000,
    });
    if (error || !data || typeof data !== 'object' || !('allowed' in data) || typeof data.allowed !== 'boolean') {
      return Response.json({ error: 'AI usage could not be checked. Please try again shortly.' }, { status: 503 });
    }
    if (data.allowed) return null;
    const retryMs = 'retry_after_ms' in data && typeof data.retry_after_ms === 'number' ? data.retry_after_ms : 86_400_000;
    return Response.json({ error: 'Daily AI limit reached. Please try again later.' }, {
      status: 429,
      headers: { 'Retry-After': String(Math.max(1, Math.ceil(retryMs / 1000))) },
    });
  } catch {
    return Response.json({ error: 'AI usage could not be checked. Please try again shortly.' }, { status: 503 });
  }
}
