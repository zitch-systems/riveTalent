'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { StatusScreen } from '@/components/system/StatusScreen';
import officeNight from '@/public/images/scenes/office-night.jpg';

const TITLE_ID = 'error-boundary-title';

// Next 16.3+ passes retry() (re-fetches the segment from the server, then
// re-renders it) as well as reset() (re-renders only, so a failed server
// fetch would just fail again). See node_modules/next/dist/docs, error.md.
export default function Error({ error, reset, retry }: {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}) {
  // Surface the real error in the browser console for devs / power users
  // without leaking it to the rendered page. error.digest is the
  // Next.js correlation id we can ask support to quote.
  useEffect(() => {
    console.error('[app/error]', error);
  }, [error]);

  // The boundary replaces the page in place, so move focus to the heading:
  // screen readers announce the failure and keyboard users start from here.
  useEffect(() => {
    document.getElementById(TITLE_ID)?.focus();
  }, []);

  return (
    <StatusScreen
      photo={officeNight}
      title="Something went wrong"
      titleId={TITLE_ID}
      description="An unexpected error stopped this page from loading. Try again, or come back in a moment."
      actions={
        <>
          <Button size="lg" onClick={() => (retry ?? reset)()}>Try again</Button>
          <Link href="/jobs" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>Browse jobs</Link>
          <Link href="/" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>Go home</Link>
        </>
      }
    >
      <p className="mt-8 max-w-[54ch] text-sm leading-relaxed text-ink-3">
        Still not working?{' '}
        <Link href="/contact" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
          Contact support
        </Link>
        {error.digest ? ' and quote the reference below.' : '.'}
      </p>
      {error.digest && (
        <p className="mt-2 text-sm text-ink-3">
          Reference <code className="font-mono text-ink">{error.digest}</code>
        </p>
      )}
    </StatusScreen>
  );
}
