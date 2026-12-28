// lib/test/browser.ts — the few browser globals the sign-in helpers touch, for
// tests that run in Node. NOT a test file itself.
import { vi } from 'vitest';

export function stubBrowser({ cookies = {}, stored = {} }: { cookies?: Record<string, string>; stored?: Record<string, string> } = {}) {
  const jar = new Map(Object.entries(cookies));
  // Object.keys(localStorage) lists the stored keys in a browser, so the
  // methods must not show up as keys.
  const localStorage: any = { ...stored };
  const method = (name: string, value: unknown) => Object.defineProperty(localStorage, name, { value, enumerable: false });
  method('getItem', (k: string) => localStorage[k] ?? null);
  method('setItem', (k: string, v: string) => { localStorage[k] = String(v); });
  method('removeItem', (k: string) => { delete localStorage[k]; });

  const document = {
    get cookie() { return [...jar].map(([k, v]) => `${k}=${v}`).join('; '); },
    set cookie(line: string) {
      const [pair, ...attributes] = line.split(';').map(s => s.trim());
      const [name, ...value] = pair.split('=');
      if (attributes.some(a => /^max-age=0$/i.test(a))) jar.delete(name);
      else jar.set(name, value.join('='));
    },
  };
  const location = { replace: vi.fn(), assign: vi.fn() };
  vi.stubGlobal('localStorage', localStorage);
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', { localStorage, document, location });
  return { jar, localStorage: localStorage as Record<string, string>, location };
}
