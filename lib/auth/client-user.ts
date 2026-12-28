// lib/auth/client-user.ts — the signed-in member as the browser keeps them.
import { resolvePlan } from '@/lib/auth/plan';
import { resolveRole } from '@/lib/auth/redirect';
import type { User, UserPlan } from '@/lib/types';

/** What to read from `profiles` to build one. */
export const CLIENT_USER_COLS = 'name,plan,role,created_at,profile_completion,plan_expires_at,suspended';

/**
 * `profile` is null when the row is missing or could not be read.
 * `currentPlan` is the plan already on screen, for the moments after a payment
 * (see resolvePlan).
 */
export function toClientUser(
  account: { id: string; email?: string | null },
  profile: any,
  currentPlan?: UserPlan,
): User {
  const role = resolveRole({ profileRole: profile?.role, email: account.email });
  return {
    id: account.id,
    email: account.email!,
    name: profile?.name ?? account.email!.split('@')[0],
    plan: resolvePlan({
      role,
      dbPlan: profile?.plan,
      planExpiresAt: profile?.plan_expires_at,
      currentClientPlan: currentPlan,
    }),
    role,
    suspended: profile?.suspended === true,
    joinedAt: profile?.created_at ?? new Date().toISOString(),
    profileCompletion: profile?.profile_completion ?? 20,
  };
}
