'use client';
// app/global-error.tsx — last-resort error boundary.
//
// app/error.tsx catches errors in the page tree, but a throw in the ROOT
// layout itself (or in error.tsx) falls through to Next's unstyled default
// page. global-error replaces the root layout, so it must render its own
// <html>/<body> and can't rely on any app providers/CSS — hence the
// self-contained <style> block below: brand navy and blue, system fonts, no
// imports, and the Match Link mark drawn inline from
// public/brand/rivetalent-mark-on-dark.svg.
import { useEffect, useRef } from 'react';

const MARK_LEFT = 'M26.906 37.539A19.5 19.5 0 1 1 36.506 29.041A10 10 0 0 1 30.906 24.613A12.5 12.5 0 1 0 21.306 31.869A22 22 0 0 0 26.906 37.539Z';
const MARK_RIGHT = 'M32.094 1.461A19.5 19.5 0 1 1 22.494 9.959A10 10 0 0 1 28.094 14.387A12.5 12.5 0 1 0 37.694 7.131A22 22 0 0 0 32.094 1.461Z';

// Every property the page relies on is set explicitly, so it renders the same
// whether or not the app's global stylesheet happens to still be loaded.
const CSS = `
.rt-ge-body{margin:0;min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:32px 20px;box-sizing:border-box;
  background:#070E1C radial-gradient(ellipse 70% 55% at 50% -10%,rgba(37,99,235,.32),rgba(37,99,235,0) 70%);color:#EEF2F7;
  font-family:"Plus Jakarta Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  -webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-align:center}
.rt-ge-main{width:100%;max-width:520px}
.rt-ge-tile{display:inline-flex;align-items:center;justify-content:center;width:88px;height:88px;border-radius:24px;background:#0F1E38;
  border:1px solid #1E3150;box-shadow:0 24px 64px -20px rgba(0,0,0,.55),0 0 0 10px rgba(37,99,235,.08)}
.rt-ge-eyebrow{margin:32px 0 0;font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#7DB2FF}
.rt-ge-title{margin:12px 0 0;font-size:32px;line-height:1.15;font-weight:800;letter-spacing:-.025em;color:#FFFFFF}
.rt-ge-text{margin:14px auto 0;max-width:420px;font-size:16px;line-height:1.6;color:#B6C2D4}
.rt-ge-actions{margin-top:32px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
.rt-ge-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:150px;height:48px;padding:0 24px;
  border-radius:10px;font:inherit;font-size:15px;font-weight:600;line-height:1;text-decoration:none;cursor:pointer;
  transition:background-color .15s ease,border-color .15s ease}
.rt-ge-primary{border:0;background:#2563EB;color:#FFFFFF;box-shadow:inset 0 1px 0 rgba(255,255,255,.14)}
.rt-ge-primary:hover{background:#1D4ED8}
.rt-ge-secondary{border:1px solid rgba(255,255,255,.28);background:transparent;color:#FFFFFF}
.rt-ge-secondary:hover{border-color:rgba(255,255,255,.55);background:rgba(255,255,255,.08)}
.rt-ge-ghost{border:0;background:transparent;color:#B6C2D4;min-width:0}
.rt-ge-ghost:hover{background:rgba(255,255,255,.08);color:#FFFFFF}
.rt-ge-btn:focus-visible{outline:2px solid #7DB2FF;outline-offset:3px}
.rt-ge-title:focus{outline:none}
.rt-ge-title:focus-visible{outline:2px solid #7DB2FF;outline-offset:6px;border-radius:6px}
.rt-ge-ref{margin:28px 0 0;font-size:12px;color:#8090A7}
.rt-ge-ref code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#B6C2D4}
@media (max-width:480px){.rt-ge-title{font-size:27px}.rt-ge-actions{flex-direction:column}.rt-ge-btn{width:100%}}
@media (prefers-reduced-motion:no-preference){.rt-ge-main{animation:rt-ge-in .45s cubic-bezier(.16,1,.3,1) both}}
@keyframes rt-ge-in{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
`;

// Next 16.3+ passes retry() (re-fetch, then re-render) as well as reset()
// (re-render only); see node_modules/next/dist/docs, error.md.
export default function GlobalError({
  error,
  reset,
  retry,
}: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error('[global-error]', error);
  }, [error]);

  // Move focus to the heading so screen readers announce the failure.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <html lang="en">
      <body className="rt-ge-body">
        <style>{CSS}</style>
        <main className="rt-ge-main">
          <span className="rt-ge-tile">
            <svg viewBox="0 0 59 39" width="54" height="36" role="img" aria-label="RiveTalent AI" focusable="false">
              <path d={MARK_LEFT} fill="#FFFFFF" />
              <path d={MARK_RIGHT} fill="#2563EB" />
            </svg>
          </span>
          <p className="rt-ge-eyebrow">Unexpected error</p>
          <h1 ref={titleRef} tabIndex={-1} className="rt-ge-title">Something went wrong</h1>
          <p className="rt-ge-text">
            An unexpected error occurred. Try again, or head back to the homepage.
          </p>
          <div className="rt-ge-actions">
            <button type="button" onClick={() => (retry ?? reset)()} className="rt-ge-btn rt-ge-primary">
              Try again
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- intentional hard navigation: this is the last-resort boundary, so force a full reload rather than client-routing with a possibly-broken app */}
            <a href="/" className="rt-ge-btn rt-ge-secondary">
              Go home
            </a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- same reason: full reload */}
            <a href="/jobs" className="rt-ge-btn rt-ge-ghost">
              Browse jobs
            </a>
          </div>
          {error.digest && (
            <p className="rt-ge-ref">Reference <code>{error.digest}</code></p>
          )}
        </main>
      </body>
    </html>
  );
}
