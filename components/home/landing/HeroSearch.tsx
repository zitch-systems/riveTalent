'use client';
// Hero search island: keyword + "Search jobs" → /jobs?q=<value>.
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { searchPill, searchPillButton, searchPillInput } from '@/components/ui/search-pill';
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
      className={cn(searchPill, className)}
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
        className={searchPillInput}
      />
      <button type="submit" className={searchPillButton}>
        <Search className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Search jobs</span>
      </button>
    </form>
  );
}
