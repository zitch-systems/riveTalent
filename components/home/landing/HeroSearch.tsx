'use client';
// Hero search island: keyword + "Search jobs" → /jobs?q=<value>. The popular
// chips open the same category pages as the "Browse by category" tiles.
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const POPULAR = [
  { slug: 'engineering', label: 'Engineering' },
  { slug: 'design',      label: 'Design' },
  { slug: 'data',        label: 'Data & AI' },
  { slug: 'marketing',   label: 'Marketing' },
];

export function HeroSearch({ className }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState('');

  function go(e: FormEvent) {
    e.preventDefault();
    const v = q.trim();
    router.push(v ? `/jobs?q=${encodeURIComponent(v)}` : '/jobs');
  }

  return (
    <div className={className}>
      <form
        role="search"
        onSubmit={go}
        className="group flex items-center gap-2 rounded-[14px] border border-line-strong bg-surface p-1.5 pl-4 shadow-raised transition-[border-color,box-shadow] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/35"
      >
        <Search className="h-5 w-5 shrink-0 text-ink-4" aria-hidden="true" />
        <label htmlFor="hero-search" className="sr-only">Search remote jobs</label>
        <input
          id="hero-search"
          type="search"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Job title, skill or keyword"
          autoComplete="off"
          enterKeyHint="search"
          className="h-12 w-0 min-w-0 flex-1 border-0 bg-transparent p-0 text-base text-ink placeholder:text-ink-4 focus:outline-none focus:ring-0"
        />
        <button
          type="submit"
          className="inline-flex h-12 shrink-0 items-center gap-2 rounded-[10px] bg-primary px-4 text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-primary-hover sm:px-6"
        >
          <span className="hidden sm:inline">Search jobs</span>
          <span className="sm:hidden">Search</span>
          <ArrowRight className="hidden h-4 w-4 sm:block" aria-hidden="true" />
        </button>
      </form>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] font-medium text-ink-4">Popular:</span>
        {POPULAR.map(p => (
          <a
            key={p.slug}
            href={`/jobs/category/${p.slug}`}
            className={cn(
              'inline-flex h-11 items-center rounded-full border border-line bg-surface/70 px-3 text-[13px] font-medium text-ink-2 backdrop-blur sm:h-8',
              'transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary-soft-ink',
            )}
          >
            {p.label}
          </a>
        ))}
      </div>
    </div>
  );
}
