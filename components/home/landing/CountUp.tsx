'use client';
// Counts up to `value` the first time it scrolls into view. The server
// renders the real number (no "0" for crawlers or no-JS visitors); the
// animation only runs for numbers that start below the fold, and never with
// reduced motion.
import { useEffect, useRef, useState } from 'react';

export function CountUp({ value, className, durationMs = 1400 }: { value: number; className?: string; durationMs?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || value <= 0) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return; // already visible: no animation
    setShown(0);
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      let last = -1;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const v = Math.round((1 - Math.pow(1 - t, 3)) * value);
        if (v !== last) { last = v; setShown(v); }
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, durationMs]);

  return <span ref={ref} className={className}>{shown.toLocaleString()}</span>;
}
