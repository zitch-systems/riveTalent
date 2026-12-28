// lib/rate-limit-shared.ts
// A limit that all server instances count together, kept in the database by
// consume_rate_limit(). The mobile app's AI functions spend from the same
// `ai:<tool>:<user id>` keys. If the database can't answer, this instance
// falls back to its own count.
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { logWarn } from '@/lib/log';
import { rateLimit, releaseRateLimit, type RateLimitResult } from '@/lib/rate-limit';

export interface SharedLimit extends RateLimitResult {
  /** Gives the turn back, for when the work it paid for failed. */
  refund: () => Promise<void>;
}

export async function sharedRateLimit(key: string, limit: number, windowMs: number): Promise<SharedLimit> {
  try {
    const db = createAdminSupabaseClient();
    const { data, error } = await db.rpc('consume_rate_limit', { p_key: key, p_limit: limit, p_window_ms: windowMs });
    if (error) throw new Error(error.message);
    return {
      success: data.allowed === true,
      remaining: data.remaining,
      resetAt: Date.now() + (data.allowed ? windowMs : data.retry_after_ms),
      refund: async () => {
        const { data: row } = await db.from('api_rate_limits').select('hits').eq('key', key).maybeSingle();
        if (!row) return;
        // A row holds at least one hit, so the last one goes with the row.
        // Matching on the count read above keeps a parallel request's hit.
        const table = db.from('api_rate_limits');
        const write = row.hits > 1 ? table.update({ hits: row.hits - 1 }) : table.delete();
        await write.eq('key', key).eq('hits', row.hits);
      },
    };
  } catch (err: any) {
    logWarn({ event: 'rate_limit.shared_unavailable', error: err?.message ?? String(err) });
    return { ...rateLimit(key, limit, windowMs), refund: async () => releaseRateLimit(key) };
  }
}
