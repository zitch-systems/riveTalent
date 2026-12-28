'use client';
// app/(member)/match/page.tsx — Job Match
// Paste a JD → see matched / gap / partial keywords + a match score + tips.
// The analysis is local + deterministic (no AI quota), in
// lib/member/job-match.ts. Swap analyseMatch() for an LLM call when richer
// matching is wanted — the UI only needs the MatchResult shape. Because it runs
// locally, the copy calls it a keyword match estimate and never AI analysis.
// Skills come only from the member's saved CV: with none saved there is no
// score, just the job's keywords and a prompt to add skills (no stand-in skill
// set). A saved sample CV does not count (isSampleCv).
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BarChart3, FileText, Info, Lightbulb, RotateCcw, Target } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { readCvDraft } from '@/lib/member/drafts';
import { useMemberGate } from '@/lib/member/use-member-gate';
import { analyseMatch, parseSkills, MIN_SKILLS, type MatchResult } from '@/lib/member/job-match';
import type { User } from '@/lib/types';
import { MemberLoading } from '@/components/member/MemberLoading';
import { PageHeader, MatchRing, Badge, EmptyState, InlineAlert } from '@/components/ui/primitives';
import { Button } from '@/components/ui/Button';
import { Field, Textarea } from '@/components/ui/Field';
import { SearchArt } from '@/components/brand/Illustrations';
import { cn } from '@/lib/utils';
import { ToolPage, ToolPanel, isSampleCv } from '../cv/_components/tool-ui';

/** Skills from the member's CV Builder draft; none if it is still a sample CV. */
function userSkills(owner: User): string[] {
  const cv = readCvDraft(owner);
  if (!cv || isSampleCv(cv)) return [];
  return parseSkills(cv.skills);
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
  const user = useAuthStore((s) => s.user);
  if (!ready || !user) return <MemberLoading />;
  return <JobMatch key={user.id} owner={user} />;
}

function JobMatch({ owner }: { owner: User }) {
  const [jd, setJd] = useState('');
  const [result, setResult] = useState<MatchResult | null>(null);
  const [skills] = useState(() => userSkills(owner));
  const skillCount = skills.length;
  const taRef = useRef<HTMLTextAreaElement>(null);

  const canAnalyse = useMemo(() => jd.trim().length >= 40, [jd]);

  function run() {
    if (!canAnalyse) return;
    setResult(analyseMatch(jd, skills));
  }
  function reset() {
    setJd('');
    setResult(null);
    taRef.current?.focus();
  }

  return (
    <ToolPage>
      <PageHeader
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
                : result.score === null
                  ? 'Not enough to compare, so no match score.'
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
              description="We could not find skills from our list or your CV in this description, so there is nothing to compare. Try pasting the requirements section."
            />
          ) : (
            <div className="space-y-6">
              {result.score !== null ? (
                <div className="flex items-center gap-5 rounded-md bg-surface-2 p-4 sm:p-5">
                  <MatchRing value={result.score} size={88} label="keyword match estimate" />
                  <div className="min-w-0">
                    <div className="text-lg font-bold tracking-[-0.015em] text-ink">{SCORE_LABEL(result.score)}</div>
                    <p className="mt-1 text-[13px] leading-relaxed text-ink-3">
                      Your CV names {result.matched.length} of the {result.total} skills we found in this job description.
                    </p>
                  </div>
                </div>
              ) : result.hasSkills ? (
                <InlineAlert tone="warning" title="Not enough to compare">
                  We recognised only {result.total} skill{result.total === 1 ? '' : 's'} in this job description, and a
                  score needs at least {MIN_SKILLS}. Try pasting the requirements section.
                </InlineAlert>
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
