// app/ai/page.tsx — How to add the RiveTalent AI connector to an AI assistant.
import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/Button';
import { MarketingHero } from '@/components/marketing/MarketingHero';
import { MarketingSection } from '@/components/marketing/MarketingSection';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: { absolute: 'Use RiveTalent AI in your AI assistant' },
  description: 'Add RiveTalent AI to Claude or another AI assistant and search open jobs by the country you live in.',
  alternates: { canonical: '/ai' },
};

const ADDRESS = 'https://www.rivetalent.com/mcp';

const SECTIONS = [
  {
    id: 'does',
    title: 'What it does',
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Searches open jobs by the country you live in, by field and by work type.</li>
        <li>Gets the monthly hiring numbers.</li>
      </ul>
    ),
  },
  {
    id: 'add',
    title: 'Add it',
    body: (
      <>
        <p>This is the address to add:</p>
        <pre className="whitespace-pre-wrap break-all rounded-lg border border-line bg-surface-2 p-4 text-sm text-ink">
          <code className="select-all">{ADDRESS}</code>
        </pre>
        <p>In Claude: Settings, then Connectors, then Add custom connector, and paste the address.</p>
        <p>Other assistants that support MCP connectors can use the same address.</p>
        <p>Then ask something like: find remote design jobs open to someone in Kenya.</p>
      </>
    ),
  },
  {
    id: 'privacy',
    title: 'Privacy',
    body: (
      <>
        <p>There is no sign-in and it does not ask for personal data. To stop abuse, we count requests from each network address.</p>
        <p>It only returns what the public jobs pages show. Employer names stay hidden.</p>
        <p>What you type to your assistant is also covered by that assistant’s own privacy terms.</p>
      </>
    ),
  },
];

export default function AiAssistantPage() {
  return (
    <>
      <MarketingHero
        size="md"
        narrow
        title="Use RiveTalent AI in your AI assistant"
        lead="Ask your assistant for jobs that hire people where you live."
      />
      <MarketingSection size="narrow" className="pb-16 pt-0 sm:pb-24 sm:pt-0">
        <div className="divide-y divide-line border-t border-line">
          {SECTIONS.map(({ id, title, body }) => (
            <section key={id} aria-labelledby={`${id}-title`} className="py-8 sm:py-10">
              <h2 id={`${id}-title`} className="text-lg font-bold tracking-[-0.015em] text-ink">{title}</h2>
              <div className="mt-4 max-w-[62ch] space-y-4 text-base leading-relaxed text-ink-2">{body}</div>
            </section>
          ))}
        </div>
        <Link href="/jobs" className={buttonVariants({ size: 'lg' })}>Browse jobs</Link>
      </MarketingSection>
    </>
  );
}
