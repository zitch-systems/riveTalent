// lib/jobs/companies.ts — the employer directory and company pages. They name
// employers, so only pages that checked for Pro may use this.
import { unstable_cache } from 'next/cache';
import { companySlug } from '@/lib/company-slug';
import { notExpired, NOT_FLAGGED } from '@/lib/jobs-visibility';
import { createAdminSupabaseClient } from '@/lib/supabase/server';

const ROWS = 1000; // the most PostgREST answers at once
export const COMPANY_PAGE = 50;

export interface Company {
  name: string;
  logo: string | null;
  jobCount: number;
  categories: string[];
  featured: boolean;
}

/** "Carvana" rather than "carvana", then the spelling used most. */
function better(a: { name: string; count: number }, b: { name: string; count: number }): boolean {
  const capital = (name: string) => /[A-Z]/.test(name);
  return capital(a.name) === capital(b.name) ? a.count > b.count : capital(a.name);
}

export async function readCompanies(): Promise<Company[]> {
  const db = createAdminSupabaseClient();
  // Spellings that share a page ("carvana", "Carvana") are one company.
  const bySlug = new Map<string, Company & { nameCount: number }>();
  for (let from = 0; ; from += ROWS) {
    const { data, error } = await db.rpc('companies_aggregate')
      .order('job_count', { ascending: false }).order('name').range(from, from + ROWS - 1);
    if (error) throw new Error(error.message);
    for (const row of data) {
      const slug = companySlug(row.name);
      if (!slug) continue; // no page to link to
      const count = Number(row.job_count);
      const company = bySlug.get(slug);
      if (!company) {
        bySlug.set(slug, {
          name: row.name, nameCount: count, logo: row.logo, jobCount: count,
          categories: row.categories ?? [], featured: !!row.featured,
        });
        continue;
      }
      if (better({ name: row.name, count }, { name: company.name, count: company.nameCount })) {
        company.name = row.name;
        company.nameCount = count;
      }
      company.jobCount += count;
      company.categories = [...new Set([...company.categories, ...(row.categories ?? [])])];
      company.featured ||= !!row.featured;
    }
    if (data.length < ROWS) break;
  }
  return [...bySlug.values()]
    .map(({ nameCount: _, ...company }) => company)
    .sort((a, b) => b.jobCount - a.jobCount || a.name.localeCompare(b.name));
}

/** Every company with a visible job. The database reads most of the jobs table
 *  for each thousand rows of this, so the answer is kept for six hours. */
export const allCompanies = unstable_cache(readCompanies, ['companies'], { revalidate: 6 * 3600 });

export interface CompanyJob {
  id: string;
  title: string;
  company: string;
  location: string | null;
  posted_at: string | null;
  salary_min: number | null;
  salary_max: number | null;
  currency: string | null;
}

/** The filter for every spelling that companySlug() turns into this slug. The
 *  trigram index needs three letters in a row, or the whole name. */
export function companyFilter(slug: string): ['imatch' | 'ilike', string] {
  const words = slug.split('-');
  return words.some(word => word.length >= 3)
    ? ['imatch', `^[^a-z0-9]*${words.join('[^a-z0-9]+')}[^a-z0-9]*$`]
    : ['ilike', words.join('_')];
}

/** One page of a company's visible jobs, newest first. Null: no such company. */
export async function companyJobs(slug: string, page: number): Promise<{ name: string; jobs: CompanyJob[]; total: number } | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return null;

  const from = (page - 1) * COMPANY_PAGE;
  const { data, count, error } = await createAdminSupabaseClient()
    .from('jobs')
    .select('id, title, company, location, posted_at, salary_min, salary_max, currency', { count: 'exact' })
    .eq('is_active', true)
    .or(notExpired())
    .or(NOT_FLAGGED)
    .filter('company', ...companyFilter(slug))
    .order('posted_at', { ascending: false })
    .order('id')
    .range(from, from + COMPANY_PAGE - 1);
  if (error && error.code !== 'PGRST103') throw new Error(error.message); // PGRST103: past the last page
  if (!data?.length) return null;

  const spellings = new Map<string, number>();
  for (const { company } of data) spellings.set(company, (spellings.get(company) ?? 0) + 1);
  const [name] = [...spellings].map(([name, count]) => ({ name, count })).sort((a, b) => (better(a, b) ? -1 : 1));
  return { name: name.name.trim(), jobs: data as CompanyJob[], total: count ?? data.length };
}
