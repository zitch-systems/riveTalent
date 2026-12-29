import { describe, it, expect } from 'vitest';
import { adminNext, ADMIN_LOGIN_PATH, ADMIN_VERIFY_PATH } from './next';

// The private admin sign-in (/admin/login) continues to the page an operator
// asked for, but only ever somewhere inside the admin area: `next` comes from
// the address bar and is attacker-controllable.
describe('adminNext', () => {
  it('defaults to the admin overview', () => {
    expect(adminNext(null)).toBe('/admin');
    expect(adminNext('')).toBe('/admin');
  });

  it('keeps pages inside the admin area', () => {
    expect(adminNext('/admin')).toBe('/admin');
    expect(adminNext('/admin/users')).toBe('/admin/users');
    expect(adminNext('/admin/jobs?tab=flagged')).toBe('/admin/jobs?tab=flagged');
    expect(adminNext(ADMIN_VERIFY_PATH)).toBe(ADMIN_VERIFY_PATH);
  });

  it('never loops back to the sign-in page', () => {
    expect(adminNext('/admin/%6Cogin')).toBe('/admin');
    expect(adminNext('/admin/x/../login')).toBe('/admin');
    expect(adminNext(ADMIN_LOGIN_PATH)).toBe('/admin');
    expect(adminNext(`${ADMIN_LOGIN_PATH}?next=/admin`)).toBe('/admin');
  });

  it('refuses anything outside the admin area', () => {
    for (const bad of ['/dashboard', '/adminx', '/administrator', '//evil.com', 'https://evil.com',
      '/admin\\evil.com', '/admin/../dashboard', '/\tadmin', 'javascript:alert(1)',
      '/admin/%2e%2e/dashboard', '/admin/%2E%2E/jobs', '/admin/./../dashboard', '/admin/%2e%2e%2fdashboard']) {
      expect(adminNext(bad)).toBe('/admin');
    }
  });
});
