'use client';
import { useLinkStatus } from 'next/link';

// Must be rendered inside a positioned <Link>. Empty and hidden from screen
// readers, so the link keeps its name.
export function PagerPending() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span aria-hidden="true" className="rt-link-pending absolute inset-x-2 bottom-1 h-0.5 rounded-full bg-current" />;
}
