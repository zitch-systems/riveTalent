'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, Pause, Play } from 'lucide-react';
import { waLink } from '@/lib/whatsapp';
import { isMemberRoute } from '@/lib/member-routes';
import { setMotionOff, useMotionOff } from '@/lib/motion';
import { Logo, LogoMark } from '@/components/brand/Logo';
import { isHandoffRoute } from './nav-config';

// High-res SVG social icons - crisp at any resolution
const SOCIAL = [
  {
    name: 'X (Twitter)',
    href: 'https://x.com/remotejobs44',
    color: '#000000',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.748l7.73-8.835L1.254 2.25H8.08l4.259 5.633zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://facebook.com/remotejobs44',
    color: '#1877F2',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: 'https://instagram.com/remotejobs_44',
    color: '#E4405F',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
      </svg>
    ),
  },
  {
    name: 'WhatsApp',
    href: waLink(),
    color: '#25D366',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    href: 'https://linkedin.com/company/remotejobs44',
    color: '#0A66C2',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
      </svg>
    ),
  },
  {
    name: 'TikTok',
    href: 'https://www.tiktok.com/@remotejobs_44',
    color: '#000000',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.2 8.2 0 004.79 1.53V6.77a4.85 4.85 0 01-1.02-.08z"/>
      </svg>
    ),
  },
  {
    name: 'YouTube',
    href: 'https://youtube.com/@remotejobs44',
    color: '#FF0000',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
      </svg>
    ),
  },
  {
    name: 'Snapchat',
    href: 'https://snapchat.com/add/remotejobs44',
    color: '#FFFC00',
    svg: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
        <path d="M12.206.793c.99 0 4.347.276 5.93 3.821.529 1.193.403 3.219.299 4.847l-.003.06c-.012.18-.022.345-.03.51.075.045.203.09.401.09.3-.016.659-.12 1.033-.301.165-.088.344-.104.464-.104.182 0 .359.029.509.09.45.149.734.479.734.838.015.449-.39.839-1.213 1.168-.089.029-.209.075-.344.119-.45.135-1.139.36-1.333.81-.09.224-.061.524.12.868l.015.015c.06.136 1.526 3.475 4.791 4.014.255.044.435.27.42.509 0 .075-.015.149-.045.225-.24.569-1.273.988-3.146 1.271-.059.091-.12.375-.164.57-.029.179-.074.36-.134.553-.076.271-.27.405-.555.405h-.03c-.135 0-.313-.031-.538-.074-.36-.075-.765-.135-1.273-.135-.3 0-.599.015-.913.074-.6.104-1.123.464-1.723.884-.853.599-1.826 1.288-3.294 1.288-.06 0-.119-.015-.18-.015h-.149c-1.468 0-2.427-.675-3.279-1.288-.599-.42-1.107-.779-1.707-.884-.314-.045-.629-.074-.928-.074-.54 0-.958.089-1.272.149-.211.043-.391.074-.54.074-.374 0-.523-.224-.583-.42-.061-.192-.09-.389-.135-.567-.046-.181-.105-.494-.166-.57-1.918-.222-2.95-.642-3.189-1.226-.031-.063-.052-.15-.055-.225-.015-.243.165-.465.42-.509 3.264-.54 4.73-3.879 4.791-4.02l.016-.029c.18-.345.224-.645.119-.869-.195-.434-.884-.658-1.332-.809-.121-.029-.24-.074-.346-.119-1.107-.435-1.257-.93-1.197-1.273.09-.479.674-.793 1.168-.793.146 0 .27.029.383.074.42.194.789.3 1.104.3.234 0 .384-.06.465-.105l-.046-.569c-.098-1.626-.225-3.651.307-4.837C7.392 1.077 10.739.807 11.727.807l.419-.015h.06z"/>
      </svg>
    ),
  },
];

// Point to the indexable programmatic landing pages
// (`/jobs/category/[slug]`), not the faceted `/jobs?category=` query:
// the latter is client-rendered and not separately indexed, so PageRank
// arriving on the canonical pages had nowhere to flow back to.
const FOOTER_LINKS = {
  'Find work': [
    { label: 'All remote jobs',  href: '/jobs' },
    { label: 'Engineering',      href: '/jobs/category/engineering' },
    { label: 'Design',           href: '/jobs/category/design' },
    { label: 'Marketing',        href: '/jobs/category/marketing' },
    { label: 'Finance',          href: '/jobs/category/finance' },
    { label: 'By industry',      href: '/jobs/industry' },
    { label: 'By city',          href: '/jobs/city' },
  ],
  // Surface the programmatic-SEO hub pages here so they get a sitewide
  // internal link (PageRank) on every page; previously they were reachable
  // only from the sitemap, which passes no internal anchor signal.
  'Rive AI': [
    { label: 'Rive AI overview', href: '/rive-ai' },
    { label: 'Job Match',        href: '/match' },
    { label: 'CV Builder',       href: '/cv' },
    { label: 'Cover Letters',    href: '/cover-letters' },
    { label: 'Mock Interview',   href: '/interview' },
    { label: 'Interview Prep',   href: '/interview-prep' },
    { label: 'Courses',          href: '/courses' },
    { label: 'Salary guide',     href: '/salary-guide' },
    { label: 'Career guides',    href: '/resources' },
  ],
  Explore: [
    { label: 'Companies hiring', href: '/companies' },
    { label: 'Remote Hiring Index', href: '/insights/hiring-index' },
    { label: 'Use in your AI assistant', href: '/ai' },
    { label: 'Compare job boards', href: '/compare' },
    { label: 'How it works',     href: '/how-it-works' },
    { label: 'For employers',    href: '/for-employers' },
    { label: 'Blog',             href: '/blog' },
  ],
  Company: [
    { label: 'About',            href: '/about' },
    { label: 'Pricing',          href: '/pricing' },
    { label: 'FAQ',              href: '/faq' },
    { label: 'Contact',          href: '/contact' },
  ],
};

const LEGAL_LINKS = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms',   href: '/terms' },
  { label: 'Cookies', href: '/cookies' },
];

// The working support mailbox stays on the legacy domain until the new
// sender domain's DNS and mailboxes are verified (docs/RIVETALENT_TRANSITION.md),
// so the address is linked but not printed as old-brand text.
const SUPPORT_EMAIL = 'hello@rivetalent.com';

export function Footer() {
  // Signed-in member routes use the MemberShell chrome instead of the
  // marketing footer.
  const pathname = usePathname();
  const still = useMotionOff();
  // Hidden on member routes, the /admin portal (chromeless, own sidebar) and
  // the mobile app's hand-off pages (/mobile/*, noindex).
  if (isMemberRoute(pathname) || pathname.startsWith('/admin') || isHandoffRoute(pathname)) return null;
  // Rendered on every breakpoint. Under mobile-first indexing Googlebot crawls
  // the mobile viewport, so a footer hidden on mobile starved the
  // programmatic landing pages of their sitewide internal links. Extra bottom
  // padding on mobile clears the fixed BottomNav.
  return (
    <footer className="relative overflow-hidden print:hidden bg-navy text-white dark:border-t dark:border-line dark:bg-night-950">
      {/* Oversized mark as a quiet watermark, turning slowly while it is on screen */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 [content-visibility:auto]">
        <div className="absolute right-0 top-[210px] -translate-y-1/2 translate-x-[34%] opacity-[0.07] lg:translate-x-[22%]">
          {/* The box turns, not the drawing: phones do that without redrawing. */}
          <div className="rt-wheel">
            <LogoMark still tone="dark" title="" className="h-[340px] w-auto lg:h-[400px]" />
          </div>
        </div>
      </div>

      <div className="relative mx-auto max-w-[1200px] px-5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-16 sm:px-6 md:pb-10 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:grid-cols-12">

          {/* Brand */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-4 lg:pr-8">
            <Link href="/" aria-label="RiveTalent AI home" className="inline-flex rounded-md transition-opacity hover:opacity-85">
              <Logo tone="dark" title="" className="h-[26px]" />
            </Link>
            <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-white/65">
              Remote job discovery and Rive AI career tools that connect talent with global opportunities.
            </p>
            <a href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white/85 transition-colors hover:text-white">
              <Mail className="h-4 w-4 text-brand-400" aria-hidden="true" />
              Email support
            </a>

            {/* Social icons */}
            <ul className="-mx-3 mt-4 flex sm:mx-0 sm:mt-6 sm:flex-wrap sm:gap-2" aria-label="RiveTalent AI on social media">
              {SOCIAL.map(s => (
                <li key={s.name} className="flex-1 sm:flex-none">
                  <a
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.name}
                    className="grid h-11 place-items-center rounded-md text-white/75 transition-colors duration-150 hover:bg-white/10 hover:text-white sm:w-11 sm:border sm:border-white/15 sm:hover:border-white/30 [&_svg]:h-5 [&_svg]:w-5 sm:[&_svg]:h-[18px] sm:[&_svg]:w-[18px]"
                  >
                    {s.svg}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Link columns */}
          {Object.entries(FOOTER_LINKS).map(([title, links]) => (
            <nav key={title} aria-label={title} className="lg:col-span-2">
              <h2 className="text-[13px] font-bold text-white">{title}</h2>
              <ul className="mt-2">
                {links.map(link => (
                  <li key={link.href}>
                    <Link href={link.href} prefetch={false} className="block py-2 text-sm text-white/65 transition-colors duration-100 hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-14 flex flex-col-reverse gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-white/55">
            © {new Date().getFullYear()} RiveTalent AI. All rights reserved.
          </p>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {LEGAL_LINKS.map(l => (
              <li key={l.href} className="flex">
                <Link href={l.href} prefetch={false} className="text-[13px] text-white/55 transition-colors hover:text-white">{l.label}</Link>
              </li>
            ))}
            <li className="flex motion-reduce:hidden">
              <button type="button" onClick={() => setMotionOff(!still)} className="-my-2 inline-flex min-h-[44px] items-center gap-1.5 text-[13px] text-white/55 transition-colors hover:text-white">
                {still ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
                {still ? 'Play animations' : 'Pause animations'}
              </button>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
