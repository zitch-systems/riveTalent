import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadProfile, adminDeniedHref } from './profile';

afterEach(() => { vi.unstubAllGlobals(); });

describe('loadProfile', () => {
  it('reads the profile from the server, which knows the private admin email list', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ profile: { role: 'admin', name: 'Op' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await loadProfile()).toEqual({ role: 'admin', name: 'Op' });
    expect(fetchMock).toHaveBeenCalledWith('/api/profile', expect.objectContaining({ cache: 'no-store' }));
  });

  it('returns null when the server cannot answer, so callers retry instead of guessing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 500 })));
    expect(await loadProfile()).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    expect(await loadProfile()).toBeNull();
  });
});

describe('adminDeniedHref', () => {
  it('sends a signed-in non-admin to the admin sign-in with the reason and the page they wanted', () => {
    const to = new URL(adminDeniedHref('/admin/users'), 'https://x.invalid');
    expect(to.pathname).toBe('/admin/login');
    expect(to.searchParams.get('denied')).toBe('no-access');
    expect(to.searchParams.get('next')).toBe('/admin/users');
  });

  it('can say the access could not be checked, rather than refused', () => {
    const to = new URL(adminDeniedHref('/admin', 'unchecked'), 'https://x.invalid');
    expect(to.searchParams.get('denied')).toBe('unchecked');
  });

  it('never points anywhere outside the admin area', () => {
    const to = new URL(adminDeniedHref('/dashboard'), 'https://x.invalid');
    expect(to.pathname).toBe('/admin/login');
    expect(to.searchParams.get('next')).toBe('/admin');
  });
});
