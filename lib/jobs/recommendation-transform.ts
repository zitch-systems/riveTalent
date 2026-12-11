import { HIDDEN_COMPANY_LABEL, scrubCompanyIdentity } from '@/lib/jobs/company-mask';

// Shapes a jobs row for /api/recommendations. Free and anonymous callers must
// get the same identity scrub as /api/jobs (scrubCompanyIdentity): scraped
// descriptions often carry the employer's career URL or hiring email, which is
// the paid apply channel. scrubCompanyMentions only removes the company name.
export function transformRecommendedJob(j: any, seePaid: boolean, seeCompany: boolean) {
  const scrub = (t: string): string => (seeCompany ? t : scrubCompanyIdentity(t, j.company));
  return {
    id:           j.id,
    title:        scrub(j.title ?? ''),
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
    skills:       j.skills ?? [],
    applyUrl:     seePaid ? (j.apply_url   ?? null) : null,
    applyEmail:   seePaid ? (j.apply_email ?? null) : null,
    posted:       j.posted_at ?? j.created_at,
    featured:     j.featured ?? false,
    isNew:        j.is_new ?? false,
    source:       j.source ?? 'manual',
    remote:       j.remote ?? true,
  };
}
