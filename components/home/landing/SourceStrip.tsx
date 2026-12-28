'use client';
// Logo strip of well-known remote-friendly employers. Self-hosted SVGs from
// public/logos (no third-party requests); brands without a committed mark
// fall back to a wordmark. Rendered monochrome, colour on hover, with a slow
// marquee that pauses on hover, on focus and from its own pause button
// (WCAG 2.2.2). With reduced motion it becomes a still, scrollable row.
// The loop needs a second copy of the logos; that copy is hidden from
// assistive technology so the names are announced once.
import { useId, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Brand { name: string; slug?: string }

const COMPANIES: Brand[] = [
  { name: 'GitLab', slug: 'gitlab' }, { name: 'Stripe', slug: 'stripe' }, { name: 'Shopify', slug: 'shopify' },
  { name: 'Vercel', slug: 'vercel' }, { name: 'Netlify', slug: 'netlify' }, { name: 'Notion', slug: 'notion' },
  { name: 'Figma', slug: 'figma' }, { name: 'Cloudflare', slug: 'cloudflare' }, { name: 'GitHub', slug: 'github' },
  { name: 'Atlassian', slug: 'atlassian' }, { name: 'Coinbase' }, { name: 'Datadog', slug: 'datadog' },
  { name: 'MongoDB', slug: 'mongodb' }, { name: 'DigitalOcean', slug: 'digitalocean' }, { name: 'Zapier', slug: 'zapier' },
  { name: 'Automattic', slug: 'automattic' }, { name: 'HashiCorp', slug: 'hashicorp' }, { name: 'Dropbox', slug: 'dropbox' },
  { name: 'Linear', slug: 'linear' }, { name: 'Webflow', slug: 'webflow' }, { name: 'Spotify', slug: 'spotify' },
  { name: 'Asana', slug: 'asana' }, { name: 'Grammarly', slug: 'grammarly' }, { name: 'Elastic', slug: 'elastic' },
  { name: 'Twilio' }, { name: 'Canva' }, { name: 'Paystack' }, { name: 'Flutterwave' },
  { name: 'Deel' }, { name: 'Remote' }, { name: 'Andela' }, { name: 'Moniepoint' },
];

function BrandChip({ brand }: { brand: Brand }) {
  const [broken, setBroken] = useState(false);
  const showLogo = brand.slug && !broken;
  return (
    <span className="group flex shrink-0 items-center gap-2.5 px-6 text-ink-4 transition-colors hover:text-ink motion-reduce:px-3.5">
      {showLogo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/logos/${brand.slug}.svg`}
          alt=""
          loading="lazy"
          decoding="async"
          width={22}
          height={22}
          onError={() => setBroken(true)}
          className="h-[22px] w-[22px] object-contain opacity-60 grayscale transition-[filter,opacity] duration-200 group-hover:opacity-100 group-hover:grayscale-0 dark:invert dark:group-hover:invert-0"
        />
      )}
      <span className="whitespace-nowrap text-[15px] font-bold tracking-[-0.01em]">{brand.name}</span>
    </span>
  );
}

export function SourceStrip() {
  const [paused, setPaused] = useState(false);
  const titleId = useId();
  // The region takes its name from the visible line, which makes no claim
  // about who is hiring right now (the brand list is static).
  return (
    <section aria-labelledby={titleId} className="border-y border-line bg-surface/60 py-8 dark:bg-surface/30">
      <div className="flex items-center justify-center gap-2 px-5">
        <p id={titleId} className="text-center text-[13px] font-medium text-ink-4">
          Explore remote opportunities from employer boards and other sources
        </p>
        <button
          type="button"
          onClick={() => setPaused(v => !v)}
          aria-label={paused ? 'Play logo animation' : 'Pause logo animation'}
          className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink-3 transition-colors before:absolute before:-inset-1.5 before:content-[''] hover:text-ink motion-reduce:hidden"
        >
          {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>
      <div className="mask-fade-x mt-5 overflow-hidden motion-reduce:overflow-visible">
        <div
          className={cn(
            'flex w-max animate-marquee hover:[animation-play-state:paused] focus-within:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:animate-none motion-reduce:justify-center',
            paused && '[animation-play-state:paused]',
          )}
        >
          {/* Reduced motion: a static, wrapped logo wall, so nothing needs scrolling. */}
          <ul className="flex shrink-0 motion-reduce:max-w-5xl motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-3 motion-reduce:px-4">
            {COMPANIES.map(b => <li key={b.name}><BrandChip brand={b} /></li>)}
          </ul>
          <ul className="flex shrink-0 motion-reduce:hidden" aria-hidden="true">
            {COMPANIES.map(b => <li key={b.name}><BrandChip brand={b} /></li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}
