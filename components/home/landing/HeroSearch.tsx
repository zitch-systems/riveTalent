'use client';
// Hero search island: keyword + "Search jobs" → /jobs?q=<value>.
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export function HeroSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState('');

  function go(e: FormEvent) {
    e.preventDefault();
    const v = q.trim();
    router.push(v ? `/jobs?q=${encodeURIComponent(v)}` : '/jobs');
  }

  return (
    <form
      role="search"
      onSubmit={go}
      className={cn(
        'flex items-center rounded-full border border-line-control bg-surface p-1.5 pl-5 shadow-raised transition-[border-color,box-shadow] sm:pl-6',
        'focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/35',
        className,
      )}
    >
      <label htmlFor="hero-search" className="sr-only">Search remote jobs</label>
      <input
        id="hero-search"
        type="search"
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Job title, skill or keyword"
        autoComplete="off"
        enterKeyHint="search"
        className="h-12 w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-[16px] text-ink placeholder:text-ink-4 focus:outline-none focus:ring-0 sm:text-md"
      />
      <button
        type="submit"
        className="ml-2 inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-[14px] text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover sm:px-6"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Search jobs</span>
      </button>
    </form>
  );
}
