'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';

// The viewport export in app/layout.tsx follows the phone's setting, but the
// site's theme is the one picked here. Same two colours.
export function ThemeColor() {
  const { resolvedTheme } = useTheme();
  const pathname = usePathname();

  useEffect(() => {
    if (!resolvedTheme) return;
    const color = resolvedTheme === 'dark' ? '#070e1c' : '#ffffff';
    const apply = () => document
      .querySelectorAll('meta[name="theme-color"]')
      .forEach(meta => meta.setAttribute('content', color));
    apply();
    // Next can stream a new page's meta tags in after the path has changed.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true });
    return () => observer.disconnect();
  }, [resolvedTheme, pathname]);

  return null;
}
