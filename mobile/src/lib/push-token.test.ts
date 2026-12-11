// M3 / M5: push-token bookkeeping. The sender (send-job-alerts) pushes to every
// stored token, so the server row is what decides whether a device gets alerts.
import {
  pushSyncAction,
  registerDeviceToken,
  removeTokensOnSignOut,
  unregisterDeviceToken,
  type DbResult,
  type PushTokenDb,
} from './push-token';

const TOKEN = 'ExponentPushToken[abc123]';
const ok: DbResult = { error: null };
const fail: DbResult = { error: { message: 'permission denied' } };

function fakes(overrides: Partial<Record<keyof PushTokenDb, jest.Mock>> = {}, stored: string | null = TOKEN) {
  const db = {
    claim: jest.fn(async () => ok),
    deleteToken: jest.fn(async () => ok),
    deleteAllForUser: jest.fn(async () => ok),
    ...overrides,
  };
  let remembered = stored;
  const memory = {
    get: jest.fn(async () => remembered),
    set: jest.fn(async (t: string) => {
      remembered = t;
    }),
  };
  return { db, memory };
}

describe('pushSyncAction', () => {
  it('registers when signed in with match alerts on', () => {
    expect(pushSyncAction({ configured: true, userId: 'u1', alertsMatches: true })).toBe('register');
  });
  it('removes the token server-side when match alerts are switched off', () => {
    expect(pushSyncAction({ configured: true, userId: 'u1', alertsMatches: false })).toBe('unregister');
  });
  it('does nothing signed out or in demo mode', () => {
    expect(pushSyncAction({ configured: true, userId: null, alertsMatches: true })).toBe('none');
    expect(pushSyncAction({ configured: false, userId: 'u1', alertsMatches: false })).toBe('none');
  });
});

describe('registerDeviceToken', () => {
  it('claims the token (reassigning it from a previous account) and remembers it', async () => {
    const { db, memory } = fakes({}, null);
    await registerDeviceToken(db, memory, TOKEN, 'ios');
    expect(db.claim).toHaveBeenCalledWith(TOKEN, 'ios');
    expect(memory.set).toHaveBeenCalledWith(TOKEN);
  });

  it('surfaces a refused claim instead of failing silently', async () => {
    const { db, memory } = fakes({ claim: jest.fn(async () => fail) }, null);
    await expect(registerDeviceToken(db, memory, TOKEN, 'ios')).rejects.toMatchObject({ message: 'permission denied' });
    expect(memory.set).not.toHaveBeenCalled();
  });
});

describe('unregisterDeviceToken (alerts switched off)', () => {
  it('claims then deletes only this device’s token', async () => {
    const { db, memory } = fakes();
    await expect(unregisterDeviceToken(db, memory, 'u1', 'android')).resolves.toBe(true);
    expect(db.claim).toHaveBeenCalledWith(TOKEN, 'android');
    expect(db.deleteToken).toHaveBeenCalledWith('u1', TOKEN);
    expect(db.deleteAllForUser).not.toHaveBeenCalled();
  });

  it('prefers the token the device reports now', async () => {
    const { db, memory } = fakes({}, null);
    await unregisterDeviceToken(db, memory, 'u1', 'ios', 'ExponentPushToken[fresh]');
    expect(db.deleteToken).toHaveBeenCalledWith('u1', 'ExponentPushToken[fresh]');
  });

  it('reports failure when the delete keeps being refused', async () => {
    const { db, memory } = fakes({ deleteToken: jest.fn(async () => fail) });
    await expect(unregisterDeviceToken(db, memory, 'u1', 'ios')).resolves.toBe(false);
    expect(db.deleteToken).toHaveBeenCalledTimes(2);
  });
});

describe('removeTokensOnSignOut', () => {
  it('removes this device’s token and leaves the user’s other devices alone', async () => {
    const { db, memory } = fakes();
    await expect(removeTokensOnSignOut(db, memory, 'u1')).resolves.toBe(true);
    expect(db.deleteToken).toHaveBeenCalledWith('u1', TOKEN);
    expect(db.deleteAllForUser).not.toHaveBeenCalled();
  });

  it('falls back to all of the user’s rows when the device token is unknown', async () => {
    const { db, memory } = fakes({}, null);
    await removeTokensOnSignOut(db, memory, 'u1');
    expect(db.deleteAllForUser).toHaveBeenCalledWith('u1');
  });

  it('retries once and treats an error result as failure, not success', async () => {
    const deleteToken = jest.fn().mockResolvedValueOnce(fail).mockResolvedValueOnce(ok);
    const { db, memory } = fakes({ deleteToken });
    await expect(removeTokensOnSignOut(db, memory, 'u1')).resolves.toBe(true);
    expect(deleteToken).toHaveBeenCalledTimes(2);

    const always = fakes({ deleteToken: jest.fn(async () => fail) });
    await expect(removeTokensOnSignOut(always.db, always.memory, 'u1')).resolves.toBe(false);
  });
});
