'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { UnlinkedArt } from '@/components/brand/Illustrations';
import { StatusScreen } from '@/components/system/StatusScreen';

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
      art={<UnlinkedArt className="h-[120px]" />}
      eyebrow="Unexpected error"
      title="Something went wrong"
      titleId={TITLE_ID}
      description="An unexpected error stopped this page from loading. Try again, or come back in a moment."
      actions={
        <>
          <Button size="lg" onClick={() => (retry ?? reset)()}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
          <Link href="/" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
            Go home
          </Link>
          <Link href="/jobs" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
            Browse jobs
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </>
      }
    >
      <p className="mt-10 max-w-md text-[13px] leading-relaxed text-ink-3">
        Still not working?{' '}
        <Link href="/contact" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
          Contact support
        </Link>
        {error.digest ? ' and quote the reference below.' : '.'}
      </p>
      {error.digest && (
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12px] text-ink-4">
          Reference
          <code className="font-mono text-[12px] text-ink-2">{error.digest}</code>
        </p>
      )}
    </StatusScreen>
  );
}
