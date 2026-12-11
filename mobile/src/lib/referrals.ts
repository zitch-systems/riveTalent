// src/lib/referrals.ts — the signed-in user's referral code + invite count.
// The code lives on profiles.referral_code (migration_v40 gives every profile
// one by default); the referrals table records confirmed sign-ups. Attribution
// is done server-side — the app only reads the code to share and counts
// confirmed referrals.
//
// The app must never invent a code: `referral_code` isn't in the columns the
// app may update (migration_v9), so a locally made-up code would never exist
// server-side and every friend who used it would go unattributed. When there's
// no real code (or it can't be read), the invite screen hides sharing instead.
import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from './supabase';
import { useAppStore } from '@/store/app';

/** Invites needed to unlock the reward (kept in sync with the web grant). */
export const REWARD_GOAL = 3;

export interface ReferralState {
  /** The real, server-side code; null when there isn't one (or it couldn't be read). */
  code: string | null;
  count: number;
}

const SEED_REFERRAL: ReferralState = { code: 'RJ44DEMO', count: 0 };

/**
 * Read the profile's referral_code. Returns null when the profile has none;
 * throws when the read fails. Never writes: the app can't create a code.
 */
export async function fetchReferralCode(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from('profiles').select('referral_code').eq('id', userId).maybeSingle();
  if (error) throw error;
  const code = (data?.referral_code as string | null | undefined) ?? null;
  return code && code.trim() ? code : null;
}

/** Count confirmed referrals (joined or rewarded) for this user. */
export async function fetchReferralCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('referrals')
    .select('id', { count: 'exact', head: true })
    .eq('referrer_id', userId)
    .in('status', ['joined', 'rewarded']);
  if (error) throw error;
  return count ?? 0;
}

/** Referral code + invite count with a seed fallback (demo) + loading + reload. */
export function useReferral(): { state: ReferralState; goal: number; loading: boolean; reload: () => void } {
  const userId = useAppStore((s) => s.userId);
  const [state, setState] = useState<ReferralState>(SEED_REFERRAL);
  const [loading, setLoading] = useState(Boolean(isSupabaseConfigured && userId));
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setState(SEED_REFERRAL);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    (async () => {
      try {
        // Run both reads in parallel. A failed code read shows no code (the
        // screen offers a retry) rather than a made-up one.
        const [code, count] = await Promise.all([
          fetchReferralCode(userId).catch(() => null),
          fetchReferralCount(userId).catch(() => 0),
        ]);
        if (active) setState({ code, count });
      } catch {
        // Both reads already degrade; guard the IIFE so an unexpected
        // rejection can't leave the spinner up forever.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId, nonce]);

  return { state, goal: REWARD_GOAL, loading, reload: () => setNonce((n) => n + 1) };
}
