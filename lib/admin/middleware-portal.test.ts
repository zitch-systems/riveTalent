import { describe, it, expect, vi, beforeAll } from 'vitest';
import { NextRequest } from 'next/server';

// End-to-end check of the private admin entrance in middleware.ts:
//   /<slug>            → sets the access cookie, then /admin
//   /admin/* (no cookie) → 404 for everyone, sign-in screen included
//   /admin/login (cookie) → the admin's own sign-in, no session needed
//   /admin/* (cookie, signed out) → /admin/login, never the public /login
const SLUG = 'test-knock-7f3a9c';

// Signed-out visitor: the Auth server answers 401 and there is no session cookie.
vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: null }, error: { status: 401, message: 'no session' } }) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  }),
}));

let middleware: (req: NextRequest) => Promise<Response>;
let token: string;

beforeAll(async () => {
  vi.stubEnv('ADMIN_PORTAL_SLUG', SLUG);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
  ({ middleware } = await import('@/middleware'));
  const portal = await import('./portal');
  token = await portal.adminPortalToken();
});

const ORIGIN = 'https://www.rivetalent.com';
const req = (path: string, cookie?: string) =>
  new NextRequest(`${ORIGIN}${path}`, cookie ? { headers: { cookie } } : undefined);
const withPortal = () => `rj_portal=${token}`;
const isNotFound = (res: Response) =>
  (res.headers.get('x-middleware-rewrite') ?? '').endsWith('/_portal-not-found');

describe('private admin entrance', () => {
  it('the slug link sets the access cookie and opens /admin', async () => {
    const res = await middleware(req(`/${SLUG}`));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/admin');
    expect(res.headers.get('set-cookie')).toContain('rj_portal=');
  });

  it('every admin page, the sign-in included, is a 404 without the link', async () => {
    for (const path of ['/admin', '/admin/users', '/admin/login', '/admin/verify']) {
      expect(isNotFound(await middleware(req(path))), path).toBe(true);
    }
  });

  it('percent-encoded admin paths are a 404 without the link too', async () => {
    // Routing decodes the path, so /%61dmin can reach the /admin pages.
    for (const path of ['/%61dmin', '/%61dmin/login', '/%41dmin', '/admin/%6Cogin', '/%61%64%6D%69%6E/verify']) {
      expect(isNotFound(await middleware(req(path))), path).toBe(true);
    }
  });

  it('an encoded spelling of the sign-in does not skip the session check', async () => {
    const res = await middleware(req('/admin/%6Cogin', withPortal()));
    expect(res.headers.get('x-middleware-next')).toBeNull();
    expect(new URL(res.headers.get('location')!).pathname).toBe('/admin/login');
  });

  it('a wrong access cookie is still a 404', async () => {
    expect(isNotFound(await middleware(req('/admin/login', 'rj_portal=nope')))).toBe(true);
  });

  it('after the link, the admin sign-in opens without a session', async () => {
    const res = await middleware(req('/admin/login', withPortal()));
    expect(isNotFound(res)).toBe(false);
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  it('a signed-out operator goes to the admin sign-in, not the public /login', async () => {
    const res = await middleware(req('/admin/jobs?tab=flagged', withPortal()));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/admin/login');
    expect(to.searchParams.get('next')).toBe('/admin/jobs?tab=flagged');
  });

  it('the bare /admin also goes to the admin sign-in when signed out', async () => {
    const res = await middleware(req('/admin', withPortal()));
    const to = new URL(res.headers.get('location')!);
    expect(to.pathname).toBe('/admin/login');
    expect(to.searchParams.get('next')).toBe('/admin');
  });
});
