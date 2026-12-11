// src/lib/push-token.ts — server-side bookkeeping for this device's push token.
//
// Kept free of Expo / Supabase imports so it is unit-testable: lib/push.ts
// supplies the database calls and the device-local memory of the token.
//
//   * Registering claims the token through the `claim_push_token` RPC
//     (migration_v82). A device token belongs to whoever is signed in on the
//     device now; the old upsert couldn't take over a row owned by the
//     previous account (RLS), so on a shared phone that account kept getting
//     alerts.
//   * Turning "New job matches" off removes this device's row, because
//     send-job-alerts pushes to every stored token: a local flag alone
//     changed nothing.
//   * Sign-out removes this device's row (or, if the device never recorded a
//     token, the user's rows as before), retrying once and reporting errors
//     instead of treating a refused delete as success.

export type DbResult = { error: { message?: string; code?: string } | null };

export interface PushTokenDb {
  /** Make the caller the owner of `token` (insert or reassign). */
  claim(token: string, platform: string): PromiseLike<DbResult>;
  /** Delete the caller's row for `token`. */
  deleteToken(userId: string, token: string): PromiseLike<DbResult>;
  /** Delete every row the caller owns. */
  deleteAllForUser(userId: string): PromiseLike<DbResult>;
}

/** Device-local memory of the last token this device registered. */
export interface TokenMemory {
  get(): Promise<string | null>;
  set(token: string): Promise<void>;
}

export type PushSyncAction = 'register' | 'unregister' | 'none';

/** What the app should do about this device's token for the current state. */
export function pushSyncAction(state: { configured: boolean; userId: string | null; alertsMatches: boolean }): PushSyncAction {
  if (!state.configured || !state.userId) return 'none';
  return state.alertsMatches ? 'register' : 'unregister';
}

async function attempt(op: () => PromiseLike<DbResult>, tries = 2): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    try {
      const { error } = await op();
      if (!error) return true;
    } catch {
      /* network failure: retry */
    }
  }
  return false;
}

async function remembered(memory: TokenMemory): Promise<string | null> {
  try {
    return await memory.get();
  } catch {
    return null;
  }
}

/** Claim `token` for the signed-in user and remember it on the device. Throws on failure. */
export async function registerDeviceToken(db: PushTokenDb, memory: TokenMemory, token: string, platform: string): Promise<void> {
  const { error } = await db.claim(token, platform);
  if (error) throw error;
  await memory.set(token).catch(() => {});
}

/**
 * Stop pushes to this device (alerts switched off). Claims the token first so
 * a row still owned by a previous account on this device is removed too.
 * Resolves true when nothing is left server-side for this device's token.
 */
export async function unregisterDeviceToken(
  db: PushTokenDb,
  memory: TokenMemory,
  userId: string,
  platform: string,
  deviceToken: string | null = null,
): Promise<boolean> {
  const token = deviceToken ?? (await remembered(memory));
  if (!token) return true; // this device never registered a token
  await attempt(() => db.claim(token, platform), 1);
  return attempt(() => db.deleteToken(userId, token));
}

/** Sign-out: remove this device's token, or all of the user's when it isn't known. */
export async function removeTokensOnSignOut(db: PushTokenDb, memory: TokenMemory, userId: string): Promise<boolean> {
  const token = await remembered(memory);
  return attempt(() => (token ? db.deleteToken(userId, token) : db.deleteAllForUser(userId)));
}
