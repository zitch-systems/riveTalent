import { applyPageUrl } from '@/lib/jobs/apply-url';
import { HIDDEN_COMPANY_LABEL, publicSkills, scrubCompanyIdentity } from '@/lib/jobs/company-mask';
import { confirmedSkills } from '@/lib/jobs/skills';
import { plainLine } from '@/lib/job-description';
import { isNewJob } from '@/lib/utils';

// Shapes a jobs row for /api/recommendations. Free and anonymous callers must
// get the same identity scrub as /api/jobs (scrubCompanyIdentity): scraped
// descriptions often carry the employer's career URL or hiring email, which is
// the paid apply channel. scrubCompanyMentions only removes the company name.
export function transformRecommendedJob(j: any, seePaid: boolean, seeCompany: boolean) {
  const scrub = (t: string): string => (seeCompany ? t : scrubCompanyIdentity(t, j.company));
  const skills = confirmedSkills(j);
  return {
    id:           j.id,
    title:        scrub(plainLine(j.title ?? '')),
    company:      seeCompany ? j.company : HIDDEN_COMPANY_LABEL,
    logo:         seeCompany ? (j.logo ?? (j.company?.[0]?.toUpperCase() ?? '?')) : '?',
    category:     j.category ?? 'other',
    type:         j.type ?? 'full-time',
    level:        j.level ?? 'mid',
    salaryMin:    j.salary_min ?? null,
    salaryMax:    j.salary_max ?? null,
    currency:     j.currency ?? 'USD',
    location:     j.location ?? 'Worldwide',
    timezone:     j.timezone ?? null,
    description:  scrub(j.description ?? ''),
    skills:       seeCompany ? skills : publicSkills(skills, j.company),
    applyUrl:     seePaid ? applyPageUrl(j.apply_url) : null,
    applyEmail:   seePaid ? (j.apply_email ?? null) : null,
    posted:       j.posted_at ?? j.created_at,
    featured:     j.featured ?? false,
    isNew:        isNewJob(j.posted_at),
    source:       j.source ?? 'manual',
    remote:       j.remote ?? true,
  };
}
