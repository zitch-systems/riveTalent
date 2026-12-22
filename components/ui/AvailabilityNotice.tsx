'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export function AvailabilityNotice() {
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function check() {
      try {
        const res = await fetch('/api/availability', { signal: controller.signal });
        if (res.ok) setUnavailable((await res.json()).available === false);
      } catch {
        // A local network failure alone does not establish a site outage.
      }
    }
    void check();
    return () => controller.abort();
  }, []);
  if (!unavailable) return null;
  return (
    <div role="status" className="rounded-xl p-4 mb-5 bg-amber-50 text-amber-950 dark:bg-amber-950 dark:text-amber-100 text-sm leading-relaxed">
      We can’t reach the job database. Sign-in, registration and payments may be unavailable.
      Please try again later or <Link href="/resources" className="underline font-semibold">read our career guides</Link>.
    </div>
  );
}
