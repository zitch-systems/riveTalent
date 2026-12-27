import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Check, FileText, FileSignature, Target, Video, Lightbulb, Clock } from 'lucide-react';
import interviewImg from '@/public/images/interview-call.jpg';
import { Container, SectionHeading, AIBadge, MatchRing } from '@/components/ui/primitives';
import { buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

// "Career tools" bento. Copy describes what each tool does today: only the
// interview prep and CV review features call an AI model, so only those are
// labelled AI. The mini UIs are illustrations of each tool's real output.
export function CareerTools() {
  return (
    <section id="career-tools" className="scroll-mt-24 py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Career tools"
          title={<>Everything you need between <span className="text-primary-ink">“found it”</span> and “hired”.</>}
          description="Tools that work on the job you are looking at: check your fit, tailor your CV and cover letter, then practise the interview."
        />

        <div className="mt-12 grid gap-4 lg:grid-cols-6 lg:grid-rows-[auto_auto]">
          {/* Job Match: wide card */}
          <ToolCard
            className="lg:col-span-4"
            href="/match"
            icon={<Target />}
            title="Job Match"
            body="Paste a job description and see which of your skills match, which are close and which are missing, with a match score and tips to close the gaps."
          >
            <div className="mt-6 grid gap-4 rounded-lg border border-line bg-surface-2 p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:p-5">
              <MatchRing value={84} size={84} />
              <div className="grid gap-2 text-[13px]">
                <SkillRow tone="success" label="Matched" items={['React', 'TypeScript', 'REST APIs']} />
                <SkillRow tone="warning" label="Close" items={['Next.js']} />
                <SkillRow tone="danger" label="Missing" items={['GraphQL']} />
              </div>
            </div>
          </ToolCard>

          {/* CV Builder */}
          <ToolCard
            className="lg:col-span-2"
            href="/cv"
            icon={<FileText />}
            title="CV Builder"
            body="An ATS-ready CV with a live preview and a score that shows what to fix."
          >
            <div className="mt-6 rounded-lg border border-line bg-surface-2 p-4">
              <div className="flex items-center justify-between text-[13px] font-semibold text-ink-2">
                ATS score <span className="text-success-ink">88 / 100</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full w-[88%] rounded-full bg-gradient-to-r from-primary to-accent" />
              </div>
              <ul className="mt-3 space-y-1.5 text-[13px] text-ink-3">
                <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-success" />Contact details complete</li>
                <li className="flex items-center gap-2"><Check className="h-3.5 w-3.5 text-success" />Skills match the role</li>
              </ul>
            </div>
          </ToolCard>

          {/* Cover letters */}
          <ToolCard
            className="lg:col-span-2"
            href="/cover-letters"
            icon={<FileSignature />}
            title="Cover Letters"
            body="Pick the role, company and tone, add your key points, and get a clean first draft to edit."
          >
            <div className="mt-6 space-y-2 rounded-lg border border-line bg-surface-2 p-4" aria-hidden="true">
              <div className="h-2 w-11/12 rounded-full bg-line-strong" />
              <div className="h-2 w-full rounded-full bg-line" />
              <div className="h-2 w-4/5 rounded-full bg-line" />
              <div className="h-2 w-2/3 rounded-full bg-line" />
              <div className="flex gap-1.5 pt-2">
                {['Confident', 'Warm', 'Concise'].map((t, i) => (
                  <span key={t} className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', i === 0 ? 'bg-navy text-white dark:bg-white dark:text-navy' : 'bg-surface text-ink-3 ring-1 ring-line')}>{t}</span>
                ))}
              </div>
            </div>
          </ToolCard>

          {/* Interview: photo card */}
          <div className="group relative overflow-hidden rounded-lg border border-line bg-navy text-white shadow-card lg:col-span-4">
            <Image
              src={interviewImg}
              alt=""
              placeholder="blur"
              sizes="(min-width: 1024px) 760px, 100vw"
              className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/85 to-navy/20" />
            <div className="relative grid gap-8 p-6 sm:p-8 md:grid-cols-[1fr_auto] md:items-end">
              <div className="max-w-md">
                <div className="flex items-center gap-2">
                  <span className="grid h-10 w-10 place-items-center rounded-[11px] bg-white/10 text-white ring-1 ring-white/15"><Video className="h-5 w-5" /></span>
                  <AIBadge className="bg-white/10 text-accent-light">Interview prep</AIBadge>
                </div>
                <h3 className="mt-5 text-[22px] font-bold tracking-[-0.02em]">Walk into interviews prepared</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/75">
                  Get role-specific questions and talking points from AI interview prep, then rehearse with timed
                  mock interviews that score clarity, depth and structure as you go.
                </p>
                <div className="mt-6 flex flex-wrap gap-2">
                  <Link href="/interview-prep" className={buttonVariants({ variant: 'light', size: 'sm' })}>
                    <Lightbulb className="h-4 w-4" /> Prepare for a role
                  </Link>
                  <Link href="/interview" className={buttonVariants({ variant: 'outline-light', size: 'sm' })}>
                    Start a mock interview
                  </Link>
                </div>
              </div>
              <div className="hidden w-60 rounded-[14px] border border-white/15 bg-white/10 p-4 backdrop-blur-md md:block" aria-hidden="true">
                <div className="flex items-center justify-between text-xs text-white/70">
                  <span>Question 3 of 8</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />01:42</span>
                </div>
                <p className="mt-2 text-sm font-semibold leading-snug">Tell us about a project you led end to end.</p>
                <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                  {[['Clarity', 86], ['Depth', 74], ['Structure', 91]].map(([k, v]) => (
                    <div key={k} className="rounded-md bg-white/10 px-1 py-1.5">
                      <div className="font-bold">{v}</div>
                      <div className="text-white/65">{k}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Link href="/register" className={buttonVariants({ size: 'lg' })}>
            Create your free account <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="text-sm text-ink-4">Free with your account. Paid plans raise your daily AI limits.</p>
        </div>
      </Container>
    </section>
  );
}

function ToolCard({ href, icon, title, body, className, children }: {
  href: string; icon: React.ReactNode; title: string; body: string; className?: string; children?: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'group flex flex-col rounded-lg border border-line bg-surface p-6 shadow-card transition-[box-shadow,transform,border-color] duration-200 ease-out sm:p-7',
        'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <div className="flex items-center justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-[11px] bg-primary-soft text-primary-ink [&_svg]:h-5 [&_svg]:w-5">{icon}</span>
        <ArrowRight className="h-4 w-4 text-ink-5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary-ink" aria-hidden="true" />
      </div>
      <h3 className="mt-5 text-lg font-bold tracking-[-0.015em] text-ink">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-ink-3">{body}</p>
      <div aria-hidden="true">{children}</div>
    </Link>
  );
}

function SkillRow({ tone, label, items }: { tone: 'success' | 'warning' | 'danger'; label: string; items: string[] }) {
  const chip = { success: 'bg-success-soft text-success-ink', warning: 'bg-warning-soft text-warning-ink', danger: 'bg-danger-soft text-danger-ink' }[tone];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 font-semibold text-ink-3">{label}</span>
      {items.map(i => <span key={i} className={cn('rounded-full px-2 py-0.5 text-[12px] font-semibold', chip)}>{i}</span>)}
    </div>
  );
}
