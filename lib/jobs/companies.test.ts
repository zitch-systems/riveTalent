import { beforeEach, describe, expect, it, vi } from 'vitest';
import { companySlug } from '@/lib/company-slug';
import { makeSupabaseMock } from '@/lib/test/supabase-mock';

let rows: any[];
let answer: any;
let asked: any[];
vi.mock('@/lib/supabase/server', () => ({
  createAdminSupabaseClient: () => ({
    ...makeSupabaseMock(({ args }) => { asked.push(args); return answer; }),
    rpc: () => {
      const query: any = { order: () => query, range: async (from: number, to: number) => ({ data: rows.slice(from, to + 1), error: null }) };
      return query;
    },
  }),
}));
import { companyFilter, companyJobs, readCompanies } from './companies';

const row = (name: string, job_count = 1, more = {}) => ({ name, job_count, logo: null, categories: [], featured: false, ...more });
beforeEach(() => { rows = []; answer = { data: [], count: 0, error: null }; asked = []; });

describe('readCompanies', () => {
  it('reads past the first thousand', async () => {
    rows = Array.from({ length: 2500 }, (_, i) => row(`Company ${i}`));
    expect(await readCompanies()).toHaveLength(2500);
  });

  it('counts spellings that share a page as one company', async () => {
    rows = [row('carvana', 1161, { categories: ['sales'] }), row('Carvana', 491, { categories: ['sales', 'data'], featured: true }), row('Zip', 5), row('!!!', 3)];
    expect(await readCompanies()).toEqual([
      { name: 'Carvana', logo: null, jobCount: 1652, categories: ['sales', 'data'], featured: true },
      { name: 'Zip', logo: null, jobCount: 5, categories: [], featured: false },
    ]);
  });
});

describe('companyFilter', () => {
  const finds = (slug: string, name: string) => {
    const [how, value] = companyFilter(slug);
    return new RegExp(how === 'ilike' ? `^${value.replaceAll('_', '.')}$` : value, 'i').test(name);
  };
  it.each(['Meta', 'GE HealthCare', 'Johnson & Johnson', 'Acme, Inc.', ' n8n ', 'Kraków Tech', 'HP', '3M', 'E.ON'])('finds %s by its own slug', name => {
    expect(finds(companySlug(name), name)).toBe(true);
  });
  it.each([['meta', 'Metabase'], ['meta', 'Meta Platforms'], ['hp', 'HPE'], ['ge-healthcare', 'GE']])('%s is not %s', (slug, name) => {
    expect(finds(slug, name)).toBe(false);
  });
});

describe('companyJobs', () => {
  it('names the company by its best spelling and gives the full count', async () => {
    answer = { data: [{ company: 'carvana' }, { company: 'carvana' }, { company: 'Carvana ' }], count: 1652, error: null };
    expect(await companyJobs('carvana', 1)).toMatchObject({ name: 'Carvana', total: 1652 });
  });

  it('has no page past the last one, and none for a slug no company can have', async () => {
    answer = { data: null, count: null, error: { code: 'PGRST103', message: 'Requested range not satisfiable' } };
    expect(await companyJobs('carvana', 99)).toBeNull();
    asked = [];
    for (const slug of ['', '-', 'a--b', 'A', "x'y", 'a'.repeat(101)]) expect(await companyJobs(slug, 1)).toBeNull();
    expect(asked).toEqual([]);
  });

  it('does not call a failed read "not found"', async () => {
    answer = { data: null, count: null, error: { code: '57014', message: 'statement timeout' } };
    await expect(companyJobs('carvana', 1)).rejects.toThrow('statement timeout');
  });
});
