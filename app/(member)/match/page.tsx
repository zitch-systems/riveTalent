'use client';
// app/(member)/match/page.tsx — Job Match
// Paste a JD → see matched / gap / partial keywords + a match score + tips.
// The analysis is local + deterministic (no AI quota): it compares the
// keywords present in the JD against the member's CV skills. Swap analyse()
// for an LLM call when richer matching is wanted — the UI only needs the
// MatchResult shape. Because it runs locally, the copy calls it a keyword
// match estimate and never AI analysis. Skills come only from the member's
// saved CV: with none saved there is no score, just the job's keywords and
// a prompt to add skills (no stand-in skill set). A saved sample CV does not
// count (isSampleCv). Keywords are matched as whole tokens (keyword-match.ts),
// so a JD that names JavaScript is not read as asking for Java.
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BarChart3, FileText, Info, Lightbulb, RotateCcw, Target } from 'lucide-react';
import { useMemberGate } from '@/lib/member/use-member-gate';
import { MemberLoading } from '@/components/member/MemberLoading';
import { PageHeader, MatchRing, Badge, EmptyState, InlineAlert } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';
import { cn } from '@/lib/utils';
import { ToolPage, ToolEyebrow, ToolPanel, isSampleCv } from '../cv/_components/tool-ui';
import { mentionsKeyword } from './keyword-match';

// Keyword dictionary grouped so "related but not identical" skills can be
// surfaced as partial matches.
const SKILL_GROUPS: Record<string, string[]> = {
  'Frontend frameworks': ['react', 'vue', 'angular', 'svelte', 'next.js', 'nextjs', 'remix'],
  'Languages': ['javascript', 'typescript'],
  'Styling': ['css', 'tailwind', 'sass', 'styled-components'],
  'Backend': ['node.js', 'nodejs', 'express', 'python', 'django', 'go', 'golang', 'ruby', 'rails', 'java', 'php', 'laravel'],
  'APIs': ['graphql', 'rest', 'grpc', 'trpc'],
  'Cloud': ['aws', 'gcp', 'azure', 'vercel', 'netlify', 'cloudflare'],
  'DevOps': ['docker', 'kubernetes', 'ci/cd', 'terraform'],
  'Data': ['sql', 'postgres', 'postgresql', 'mysql', 'mongodb', 'redis'],
  'Testing': ['jest', 'cypress', 'playwright', 'vitest'],
  'Engineering practices': ['accessibility', 'a11y', 'performance', 'seo', 'design systems', 'component library', 'ssr', 'web components'],
  'Ways of working': ['remote', 'async', 'asynchronous', 'communication', 'leadership', 'mentoring', 'collaboration', 'agile'],
  'Tools': ['git', 'figma', 'jira'],
};

const LABELS: Record<string, string> = {
  'next.js': 'Next.js', nextjs: 'Next.js', 'node.js': 'Node.js', nodejs: 'Node.js',
  typescript: 'TypeScript', javascript: 'JavaScript', css: 'CSS', graphql: 'GraphQL',
  rest: 'REST', aws: 'AWS', gcp: 'GCP', sql: 'SQL', 'ci/cd': 'CI/CD', a11y: 'Accessibility',
  ssr: 'SSR', seo: 'SEO', asynchronous: 'Async',
};
const label = (k: string) => LABELS[k] ?? k.replace(/\b\w/g, (c) => c.toUpperCase());

const KEYWORD_TO_GROUP: Record<string, string> = (() => {
  const m: Record<string, string> = {};
  for (const [group, words] of Object.entries(SKILL_GROUPS)) for (const w of words) m[w] = group;
  return m;
})();

interface MatchResult {
  /** False when no CV skills are saved: there is nothing to score against. */
  hasSkills: boolean;
  score: number;
  total: number;
  matched: string[];
  gaps: string[];
  partial: string[];
  tips: string[];
}

function userSkills(): string[] {
  // Skills from the member's saved CV Builder draft; empty when none saved
  // or when the saved draft is still a sample CV.
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('rj44-cv-draft');
    if (raw) {
      const cv = JSON.parse(raw) as { name?: unknown; email?: unknown; skills?: string };
      if (isSampleCv(cv)) return [];
      return (cv.skills ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    }
  } catch { /* ignore */ }
  return [];
}

function analyse(jd: string): MatchResult {
  const text = jd.toLowerCase();
  const has = (kw: string) => mentionsKeyword(text, kw);

  // Distinct JD keywords (by display label, keeping first group seen).
  const found = new Map<string, string>(); // label -> group
  for (const [kw, group] of Object.entries(KEYWORD_TO_GROUP)) {
    if (has(kw)) found.set(label(kw), group);
  }

  const skills = userSkills();
  const skillLabels = new Set(skills.map(label));
  const skillGroups = new Set(skills.map((s) => KEYWORD_TO_GROUP[s]).filter(Boolean));

  const matched: string[] = [];
  const gaps: string[] = [];
  const partial: string[] = [];
  for (const [lab, group] of found) {
    if (skillLabels.has(lab)) matched.push(lab);
    else if (skillGroups.has(group)) partial.push(lab);
    else gaps.push(lab);
  }

  const total = found.size;
  const score = total === 0 ? 0 : Math.round((100 * (matched.length + 0.5 * partial.length)) / total);

  const tips: string[] = [];
  if (!skills.length) {
    return {
      hasSkills: false, score: 0, total, matched: [], partial: [], gaps: [...found.keys()],
      tips: ['Add your skills in the CV Builder and save, then analyse again to get a match score.'],
    };
  }
  if (gaps.length) tips.push(`Add ${gaps.slice(0, 2).join(' and ')} to your CV — ${gaps.length > 2 ? 'they’re' : 'it’s'} called out in this JD and missing from your skills.`);
  if (partial.length) tips.push(`You’re close on ${partial[0]} — name your specific ${found.get(partial[0]) ?? 'related'} experience explicitly.`);
  if (matched.length) tips.push(`Lead your summary with ${matched.slice(0, 2).join(' and ')} — ${matched.length > 1 ? 'they’re' : 'it’s'} a top signal for this role.`);
  tips.push('Mirror the JD’s exact wording where you honestly can. Many ATS filters look for the literal keywords, not synonyms.');

  return { hasSkills: true, score, total, matched, gaps, partial, tips };
}

const SCORE_LABEL = (n: number) =>
  n >= 85 ? 'Strong match' : n >= 70 ? 'Good match' : n >= 50 ? 'Partial match' : 'Weak match';

/** One group of keywords (matched, close or missing) with its count. */
function KeywordGroup({ title, count, tone, items, empty }: {
  title: string; count: string; tone: 'success' | 'warning' | 'danger'; items: string[]; empty?: string;
}) {
  const dot = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' }[tone];
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
          <span className={cn('h-2 w-2 rounded-full', dot)} aria-hidden="true" />
          {title}
        </h3>
        <span className="text-xs font-semibold text-ink-3 tabular">{count}</span>
      </div>
      {items.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((k) => (
            <li key={k}><Badge tone={tone}>{k}</Badge></li>
          ))}
        </ul>
      ) : (
        <p className="text-[13px] text-ink-3">{empty}</p>
      )}
    </div>
  );
}

export default function JobMatchPage() {
  const { ready } = useMemberGate();
  const [jd, setJd] = useState('');
  const [result, setResult] = useState<MatchResult | null>(null);
  // Read when the page mounts (the page shows a loader until the member is
  // confirmed, so this never affects server markup).
  const [skillCount] = useState(() => userSkills().length);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const canAnalyse = useMemo(() => jd.trim().length >= 40, [jd]);

  if (!ready) return <MemberLoading />;

  function run() {
    if (!canAnalyse) return;
    setResult(analyse(jd));
  }
  function reset() {
    setJd('');
    setResult(null);
    taRef.current?.focus();
  }

  return (
    <ToolPage>
      <PageHeader
        eyebrow={<ToolEyebrow />}
        title="Job Match"
        description="Paste a job description to compare the skills it names with the skills in your saved CV, and see the gaps worth closing."
        actions={result || jd.trim() ? (
          <Button variant="secondary" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Analyse new JD
          </Button>
        ) : undefined}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)] xl:gap-8">
        <ToolPanel
          icon={<FileText />}
          title="Job description"
          description="Paste the full listing: requirements, responsibilities, the lot."
        >
          <Field id="jm-jd" label="Paste job description" hint="We pick out the skills and tools it names, such as React, SQL or Figma.">
            <Textarea
              id="jm-jd"
              ref={taRef}
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Paste the full job description here: requirements, responsibilities, the lot. Then select Analyse match."
              aria-describedby="jm-jd-hint"
              className="min-h-[260px] sm:min-h-[340px] xl:min-h-[400px]"
            />
          </Field>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              onClick={run}
              disabled={!canAnalyse}
              aria-describedby={!canAnalyse ? 'jm-analyse-help' : undefined}
              className="w-full sm:w-auto"
            >
              <Target className="h-4 w-4" aria-hidden="true" /> Analyse match
            </Button>
            {!canAnalyse && (
              <span id="jm-analyse-help" className="text-[13px] text-ink-3">
                {jd.trim().length === 0
                  ? 'Paste a job description to analyse it (at least 40 characters).'
                  : `Paste a bit more of the job description to analyse it (${jd.trim().length} of 40 characters).`}
              </span>
            )}
          </div>
          <p className="mt-6 flex gap-2.5 border-t border-line pt-4 text-[13px] leading-relaxed text-ink-3">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-4" aria-hidden="true" />
            <span>
              {skillCount > 0
                ? `Comparing against the ${skillCount} skill${skillCount === 1 ? '' : 's'} in your saved CV. `
                : 'You have no skills saved in the CV Builder yet, so there is nothing to score against. '}
              <Link href="/cv" className="font-semibold text-primary-ink underline-offset-4 hover:underline">
                {skillCount > 0 ? 'Update your skills' : 'Add your skills'}
              </Link>
            </span>
          </p>
        </ToolPanel>

        <ToolPanel icon={<BarChart3 />} title="Your match" description="A keyword match estimate, worked out in your browser.">
          <p className="sr-only" role="status">
            {!result ? '' : !result.hasSkills
              ? 'No CV skills saved, so no match score.'
              : result.total === 0
                ? 'No recognised skills found in this job description.'
                : `${result.score}% keyword match. ${SCORE_LABEL(result.score)}.`}
          </p>
          {!result ? (
            <EmptyState
              compact
              art={<SearchArt className="h-24" />}
              title="Your match will appear here"
              description={<>Paste a job description and select <span className="font-semibold text-ink-2">Analyse match</span> to see your match score and keyword gaps.</>}
            />
          ) : result.total === 0 ? (
            <EmptyState
              compact
              art={<SearchArt className="h-24" />}
              title="No skills we recognise"
              description="We could not find skills or tools from our list in this description, so there is nothing to compare. Try pasting the requirements section."
            />
          ) : (
            <div className="space-y-6">
              {result.hasSkills ? (
                <div className="flex items-center gap-5 rounded-md bg-surface-2 p-4 sm:p-5">
                  <MatchRing value={result.score} size={88} label="keyword match estimate" />
                  <div className="min-w-0">
                    <div className="text-lg font-bold tracking-[-0.015em] text-ink">{SCORE_LABEL(result.score)}</div>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
                      Your CV names {result.matched.length} of the {result.total} skills we found in this job description.
                    </p>
                  </div>
                </div>
              ) : (
                <InlineAlert tone="warning" title="No CV skills to compare yet">
                  Save your skills in the CV Builder to get a match score.{' '}
                  <Link href="/cv" className="font-semibold underline underline-offset-4">Go to CV Builder</Link>
                </InlineAlert>
              )}

              {result.hasSkills && (
                <KeywordGroup
                  title="Matched keywords"
                  count={`${result.matched.length} matched`}
                  tone="success"
                  items={result.matched}
                  empty="None yet. Add relevant skills to your CV."
                />
              )}
              {result.partial.length > 0 && (
                <KeywordGroup
                  title="Close matches"
                  count={`${result.partial.length} partial`}
                  tone="warning"
                  items={result.partial}
                />
              )}
              <KeywordGroup
                title={result.hasSkills ? 'Gaps to address' : 'Skills this job asks for'}
                count={`${result.gaps.length} ${result.hasSkills ? 'missing' : 'found'}`}
                tone={result.hasSkills ? 'danger' : 'warning'}
                items={result.gaps}
                empty="No obvious gaps. Nice."
              />

              <div className="border-t border-line pt-5">
                <h3 className="text-sm font-bold text-ink">How to win this one</h3>
                <ul className="mt-1 divide-y divide-line">
                  {result.tips.map((t, i) => (
                    <li key={i} className="flex gap-3 py-3 text-[14px] leading-relaxed text-ink-2 last:pb-0">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" aria-hidden="true" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </ToolPanel>
      </div>
    </ToolPage>
  );
}
