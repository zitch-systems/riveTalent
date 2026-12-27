'use client';
// Logo strip of well-known remote-friendly employers. Self-hosted SVGs from
// public/logos (no third-party requests); brands without a committed mark
// fall back to a wordmark. Rendered monochrome, colour on hover, with a slow
// marquee that pauses on hover and stops for reduced motion.
import { useState } from 'react';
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
    <span className="group flex shrink-0 items-center gap-2.5 px-6 text-ink-4 transition-colors hover:text-ink">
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
  const row = [...COMPANIES, ...COMPANIES];
  return (
    <section aria-label="Employers with remote openings" className="border-y border-line bg-surface/60 py-8 dark:bg-surface/30">
      <p className="px-5 text-center text-[13px] font-medium text-ink-4">
        Explore remote opportunities from employer boards and other sources
      </p>
      <div className="mask-fade-x mt-5 overflow-hidden">
        <div className={cn('flex w-max animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none')}>
          {row.map((b, i) => <BrandChip key={`${b.name}-${i}`} brand={b} />)}
        </div>
      </div>
    </section>
  );
}
