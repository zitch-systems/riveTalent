'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Save, Star } from 'lucide-react';
import { jobsApi } from '@/lib/api';
import { useUIStore } from '@/lib/store';
import { CATEGORY_META } from '@/lib/utils';
import type { JobCategory, JobType, JobLevel } from '@/lib/types';
import { Container, PageHeader } from '@/components/ui/primitives';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field as FormField, Input, Select, Textarea } from '@/components/ui/Field';
import { SectionCard, checkboxClass } from '../../_components/admin-ui';

const CATEGORIES = Object.entries(CATEGORY_META)
  .filter(([k]) => k !== 'all')
  .map(([value, m]) => ({ value, label: m.label }));

const TYPES: { value: JobType; label: string }[] = [
  { value:'full-time',  label:'Full-time' },
  { value:'part-time',  label:'Part-time' },
  { value:'contract',   label:'Contract' },
  { value:'freelance',  label:'Freelance' },
  { value:'internship', label:'Internship' },
];

const LEVELS: { value: JobLevel; label: string }[] = [
  { value:'entry',     label:'Entry level' },
  { value:'mid',       label:'Mid level' },
  { value:'senior',    label:'Senior' },
  { value:'lead',      label:'Lead / Staff' },
  { value:'executive', label:'Executive / VP' },
];

// Declared at module scope — NOT inside NewJobPage. When this lived inside the
// component, every keystroke produced a new `Field` function identity, so React
// unmounted and remounted the entire subtree (including the <input>) on each
// character, blurring the focused field after every letter. Hoisting keeps the
// component type stable across renders so inputs retain focus.
function Field({ id, label, children, hint, required }: { id: string; label: string; children: React.ReactNode; hint?: string; required?: boolean }) {
  return (
    <FormField
      id={id}
      hint={hint}
      label={<>{label}{required && <span className="ml-0.5 text-danger-ink" aria-hidden="true">*</span>}</>}
    >
      {children}
    </FormField>
  );
}

// Numbered step marker for each form section (SectionCard wraps it in an IconBadge).
function Step({ n }: { n: number }) {
  return <span className="text-xs font-bold tabular">{n}</span>;
}

export default function NewJobPage() {
  const router  = useRouter();
  const { toast } = useUIStore();
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '', company: '', logo: '',
    category: 'engineering' as JobCategory,
    type: 'full-time' as JobType,
    level: 'mid' as JobLevel,
    location: 'Worldwide', timezone: 'Any',
    salaryMin: '', salaryMax: '', currency: 'USD',
    description: '',
    requirements: '',
    skills: '',
    benefits: '',
    applyUrl: '', applyEmail: '',
    featured: false,
  });

  function set(key: string, value: any) {
    setForm(prev => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.company || !form.description) {
      toast('Title, company and description are required', 'error');
      return;
    }
    if (!form.applyUrl.trim() && !form.applyEmail.trim()) {
      toast('Add an apply link or an apply email', 'error');
      return;
    }
    setSaving(true);
    try {
      await jobsApi.createJob({
        ...form,
        logo: form.logo || form.company[0].toUpperCase(),
        salaryMin: form.salaryMin ? parseInt(form.salaryMin) : undefined,
        salaryMax: form.salaryMax ? parseInt(form.salaryMax) : undefined,
        requirements: form.requirements ? form.requirements.split('\n').filter(Boolean) : [],
        skills: form.skills ? form.skills.split(',').map(s => s.trim()).filter(Boolean) : [],
        benefits: form.benefits ? form.benefits.split('\n').filter(Boolean) : [],
      });
      toast('Job posted successfully', 'success');
      router.push('/admin/jobs');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Container size="wide" className="py-6 sm:py-8">
      <div className="max-w-4xl">
        <Link href="/admin/jobs"
          className="mb-4 inline-flex h-11 items-center gap-2 rounded-md text-[13px] font-medium text-ink-3 transition-colors hover:text-ink md:h-8">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to jobs
        </Link>
        <PageHeader title="Post new job" description="Fill in the details below to publish a job listing." />

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic info */}
          <SectionCard title="Basic information" icon={<Step n={1} />} iconTone="primary">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id="job-title" label="Job title" required>
                <Input id="job-title" value={form.title} onChange={e => set('title', e.target.value)}
                  placeholder="e.g. Senior Frontend Engineer" required />
              </Field>
              <Field id="job-company" label="Company name" required>
                <Input id="job-company" value={form.company} onChange={e => set('company', e.target.value)}
                  placeholder="e.g. Stripe" required />
              </Field>
              <Field id="job-logo" label="Company logo" hint="Leave blank to use first letter of company name">
                <Input id="job-logo" value={form.logo} onChange={e => set('logo', e.target.value)}
                  placeholder="Letter, e.g. S" aria-describedby="job-logo-hint" />
              </Field>
              <Field id="job-category" label="Category" required>
                <Select id="job-category" value={form.category} onChange={e => set('category', e.target.value)}>
                  {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </Field>
              <Field id="job-type" label="Job type">
                <Select id="job-type" value={form.type} onChange={e => set('type', e.target.value)}>
                  {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </Field>
              <Field id="job-level" label="Level">
                <Select id="job-level" value={form.level} onChange={e => set('level', e.target.value)}>
                  {LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}
                </Select>
              </Field>
            </div>
          </SectionCard>

          {/* Location + Salary */}
          <SectionCard title="Location and compensation" icon={<Step n={2} />} iconTone="primary">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field id="job-location" label="Location">
                <Input id="job-location" value={form.location} onChange={e => set('location', e.target.value)} placeholder="Worldwide" />
              </Field>
              <Field id="job-timezone" label="Timezone">
                <Input id="job-timezone" value={form.timezone} onChange={e => set('timezone', e.target.value)} placeholder="Any" />
              </Field>
              <Field id="job-currency" label="Currency">
                <Select id="job-currency" value={form.currency} onChange={e => set('currency', e.target.value)}>
                  {['USD','EUR','GBP','NGN','CAD','AUD'].map(c => <option key={c} value={c}>{c}</option>)}
                </Select>
              </Field>
              <Field id="job-salary-min" label="Min salary / year">
                <Input id="job-salary-min" type="number" value={form.salaryMin} onChange={e => set('salaryMin', e.target.value)}
                  placeholder="60000" className="tabular" />
              </Field>
              <Field id="job-salary-max" label="Max salary / year">
                <Input id="job-salary-max" type="number" value={form.salaryMax} onChange={e => set('salaryMax', e.target.value)}
                  placeholder="120000" className="tabular" />
              </Field>
              <div className="flex items-end">
                <label className="flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-md border border-line-strong px-3.5 transition-colors hover:bg-surface-2">
                  <input type="checkbox" checked={form.featured} onChange={e => set('featured', e.target.checked)}
                    className={checkboxClass} />
                  <Star className="h-4 w-4 text-warning" aria-hidden="true" />
                  <span className="text-sm font-semibold text-ink-2">Featured job</span>
                </label>
              </div>
            </div>
          </SectionCard>

          {/* Content */}
          <SectionCard title="Job content" icon={<Step n={3} />} iconTone="primary">
            <div className="space-y-4">
              <Field id="job-description" label="Job description" hint="Markdown supported" required>
                <Textarea id="job-description" value={form.description} onChange={e => set('description', e.target.value)}
                  className="min-h-[180px] resize-y font-mono md:text-[13px]" required aria-describedby="job-description-hint"
                  placeholder="Describe the role, team, and what success looks like..." />
              </Field>
              <Field id="job-requirements" label="Requirements" hint="One per line">
                <Textarea id="job-requirements" value={form.requirements} onChange={e => set('requirements', e.target.value)}
                  className="min-h-[110px] resize-y" aria-describedby="job-requirements-hint"
                  placeholder={"5+ years React experience\nStrong TypeScript skills\nRemote-first mindset"} />
              </Field>
              <Field id="job-skills" label="Skills" hint="Comma-separated">
                <Input id="job-skills" value={form.skills} onChange={e => set('skills', e.target.value)}
                  placeholder="React, TypeScript, GraphQL, Node.js" aria-describedby="job-skills-hint" />
              </Field>
              <Field id="job-benefits" label="Benefits" hint="One per line">
                <Textarea id="job-benefits" value={form.benefits} onChange={e => set('benefits', e.target.value)}
                  className="min-h-[96px] resize-y" aria-describedby="job-benefits-hint"
                  placeholder={"Competitive salary\nRemote stipend $1,000/yr\nHealth insurance"} />
              </Field>
            </div>
          </SectionCard>

          {/* Apply links */}
          <SectionCard title="Apply details" description="Add a link, an email or both. Shown to Day Pass and Pro members only. The job closes by itself after 60 days." icon={<Step n={4} />} iconTone="primary">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field id="job-apply-url" label="Apply URL">
                <Input id="job-apply-url" type="url" value={form.applyUrl} onChange={e => set('applyUrl', e.target.value)}
                  placeholder="https://company.com/jobs/apply" />
              </Field>
              <Field id="job-apply-email" label="Apply email">
                <Input id="job-apply-email" type="email" value={form.applyEmail} onChange={e => set('applyEmail', e.target.value)}
                  placeholder="careers@company.com" />
              </Field>
            </div>
          </SectionCard>

          {/* Submit */}
          <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
            <Link href="/admin/jobs" className={buttonVariants({ variant: 'secondary', className: 'w-full sm:w-auto' })}>
              Cancel
            </Link>
            <Button type="submit" disabled={saving} loading={saving} className="w-full sm:w-auto">
              {!saving && <Save className="h-4 w-4" aria-hidden="true" />}
              {saving ? 'Publishing…' : 'Publish job'}
            </Button>
          </div>
        </form>
      </div>
    </Container>
  );
}
