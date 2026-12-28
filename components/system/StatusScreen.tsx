// Shared layout for full-page system states (404, a closed role, the error
// boundary): a quiet scene, a clear title, one sentence of help and the way
// on. On phones the title sits on the photo; from lg the photo is a window
// beside the text. Server-safe (no hooks), so app/not-found.tsx (server) and
// app/error.tsx (client) both use it.
import type { ReactNode } from 'react';
import Image, { type StaticImageData } from 'next/image';
import { Search } from 'lucide-react';
import { Container } from '@/components/ui/primitives';
import { searchPill, searchPillButton, searchPillInput } from '@/components/ui/search-pill';
import { cn } from '@/lib/utils';

export function StatusScreen({ photo, photoClassName, title, titleId, description, actions, children }: {
  /** Scene from public/images/scenes. Decorative, so it has no alt text. */
  photo: StaticImageData;
  /** Usually an object-position, to keep the subject in the crop. */
  photoClassName?: string;
  title: ReactNode;
  /** Gives the h1 this id and makes it focusable (tabIndex -1), so a boundary can move focus to it. */
  titleId?: string;
  description?: ReactNode;
  /** Buttons; they stack full width on phones and sit in a row from 640px. */
  actions?: ReactNode;
  /** Secondary content under the actions (helpful links, a support note). */
  children?: ReactNode;
}) {
  return (
    <Container className="pb-16 sm:pb-24">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:pt-14">
        <div className="relative -mx-5 overflow-hidden bg-navy [grid-area:1/1] sm:-mx-6 lg:mx-0 lg:aspect-[4/5] lg:self-start lg:rounded-xl lg:[grid-area:1/2/3/3]">
          <Image
            src={photo}
            alt=""
            fill
            loading="eager"
            fetchPriority="high"
            placeholder="blur"
            sizes="(min-width: 1024px) 700px, 130vw"
            className={cn('object-cover', photoClassName)}
          />
          <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgb(10_20_40/0.92),rgb(10_20_40/0.66)_32%,rgb(10_20_40/0.3)_60%,rgb(10_20_40/0)_90%)] lg:hidden" />
        </div>

        <h1
          id={titleId}
          tabIndex={titleId ? -1 : undefined}
          className="relative max-w-[22ch] self-end text-balance pb-6 pt-40 text-display-2 font-extrabold text-white focus:outline-none [grid-area:1/1] sm:pt-52 lg:pb-0 lg:pt-6 lg:text-ink"
        >
          {title}
        </h1>

        <div className="pt-5 lg:pt-4 lg:[grid-area:2/1]">
          {description && <p className="max-w-[54ch] text-pretty text-fluid-lead text-ink-3">{description}</p>}
          {actions && <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">{actions}</div>}
          {children}
        </div>
      </div>
    </Container>
  );
}

/**
 * Job search for system states (404, a role that is gone). A plain GET form
 * to /jobs?q=…, so it works without JavaScript; the jobs page reads `q`.
 * `id` names the input and must be unique on the page.
 */
export function StatusJobSearch({ id, label = 'Search remote jobs', className }: {
  id: string;
  label?: string;
  className?: string;
}) {
  return (
    <form action="/jobs" method="get" role="search" aria-label={label} className={cn(searchPill, 'max-w-[560px]', className)}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <input id={id} name="q" type="search" enterKeyHint="search" autoComplete="off" placeholder="Job title, skill or company" className={searchPillInput} />
      <button type="submit" className={searchPillButton}>
        <Search className="h-5 w-5" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">Search jobs</span>
      </button>
    </form>
  );
}
