import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubBrowser } from '@/lib/test/browser';

const signOut = vi.fn<(options: unknown) => Promise<unknown>>();
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth: { signOut } }) }));

const { endSession, signOutAndLeave } = await import('./sign-out');
const { useAuthStore, useJobsStore } = await import('@/lib/store');

const session = { 'sb-abc-auth-token.0': 'x', 'sb-abc-auth-token.1': 'y', theme: 'dark' };
const stored = {
  'rj44-auth': '{}', 'rj44-jobs': '{}', 'sb-abc-auth-token': '{}',
  'rj44-cv-draft:ada': '{}', 'rj44-cover-letters:ada': '[]', 'rj44-cv-draft': JSON.stringify({ name: 'Someone else' }),
  theme: 'dark',
};

beforeEach(() => {
  signOut.mockReset().mockResolvedValue({ error: null });
  useAuthStore.setState({ user: { id: 'ada', name: 'Ada', email: 'ada@example.com', plan: 'pro', role: 'user', joinedAt: '' } });
  useJobsStore.setState({ ownerId: 'ada', savedJobIds: ['a'] });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('logging out', () => {
  it('ends the session everywhere, clears the account from the browser and leaves', async () => {
    const { jar, localStorage, location } = stubBrowser({ cookies: session, stored });
    await signOutAndLeave('/login');
    expect(signOut).toHaveBeenCalledWith({ scope: 'global' });
    expect([...jar.keys()]).toEqual(['theme']);
    expect(useAuthStore.getState().user).toBeNull();
    expect(useJobsStore.getState()).toMatchObject({ ownerId: null, savedJobIds: [] });
    // The member's own drafts wait for them; everything else of ours is gone.
    expect(Object.keys(localStorage).sort()).toEqual(['rj44-cover-letters:ada', 'rj44-cv-draft:ada', 'theme']);
    expect(location.replace).toHaveBeenCalledWith('/login');
  });

  it.each([
    ['the auth server answers with an error', () => Promise.resolve({ error: new Error('503') })],
    ['there is no connection', () => Promise.reject(new TypeError('fetch failed'))],
  ])('still logs out when %s', async (_, answer) => {
    const { jar, location } = stubBrowser({ cookies: session });
    signOut.mockImplementation(answer);
    await signOutAndLeave('/');
    expect([...jar.keys()]).toEqual(['theme']);
    expect(location.replace).toHaveBeenCalledWith('/');
  });

  it('does not wait for a server that never answers', async () => {
    vi.useFakeTimers();
    const { jar } = stubBrowser({ cookies: session });
    signOut.mockReturnValue(new Promise(() => {}));
    const done = endSession('local');
    await vi.advanceTimersByTimeAsync(5000);
    await done;
    expect([...jar.keys()]).toEqual(['theme']);
  });

  it.each([
    ['“Remember me” was unticked', { 'rj44-session-only': '1' }, {}],
    ['the account was deleted', {}, { forgetDrafts: true }],
  ])('forgets the drafts too when %s', async (_, extra, options) => {
    const { localStorage } = stubBrowser({ stored: { ...stored, ...extra } });
    await signOutAndLeave('/', options);
    expect(Object.keys(localStorage)).toEqual(['theme']);
  });
});
