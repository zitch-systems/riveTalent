import Link from 'next/link';
import type { Metadata } from 'next';
import { StatusJobSearch, StatusScreen } from '@/components/system/StatusScreen';
import emptyDesk from '@/public/images/scenes/sea-desk.jpg';

export const metadata: Metadata = { title: '404 – Page Not Found' };

// Public pages people most often need after a dead link.
const HELPFUL_LINKS = [
  { href: '/jobs',      label: 'All jobs',         desc: 'Remote, on-site and relocation roles' },
  { href: '/rive-ai',   label: 'Rive AI',          desc: 'Job matches, CV, cover letters and interview practice' },
  { href: '/courses',   label: 'Courses',          desc: 'Free courses from other providers' },
  { href: '/resources', label: 'Career resources', desc: 'Guides on CVs, interviews and more' },
  { href: '/faq',       label: 'Help and FAQ',     desc: 'Answers about plans and tools' },
  { href: '/',          label: 'Home',             desc: 'Start again from the front page' },
];

// Server-rendered with no client JS: the search is a plain GET form to /jobs.
export default function NotFound() {
  return (
    <StatusScreen
      photo={emptyDesk}
      photoClassName="object-[44%_50%]"
      title="We can’t find that page"
      description="The link may be broken, or the page may have moved. Search for a role, or pick up from one of the links below."
    >
      <StatusJobSearch id="not-found-search" className="mt-6" />

      <nav aria-label="Helpful links" className="mt-9">
        <ul className="divide-y divide-line border-y border-line">
          {HELPFUL_LINKS.map(({ href, label, desc }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex flex-wrap items-baseline gap-x-4 gap-y-0.5 rounded-sm py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="text-md font-bold tracking-[-0.015em] text-ink transition-colors group-hover:text-primary-ink sm:w-40">{label}</span>
                <span className="w-full text-sm text-ink-3 sm:w-auto">{desc}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <p className="mt-6 text-sm leading-relaxed text-ink-3">
        Did a link on our site bring you here?{' '}
        <Link href="/contact" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
          Report the broken link
        </Link>
      </p>
    </StatusScreen>
  );
}
