// lib/jobs/text-search.ts — the search box of /jobs and /api/jobs.
//
// jobs.search_vector holds the employer's name too. For people who may not see
// who is hiring, a search for "SpaceX" must not list the jobs of SpaceX, all
// marked "Hidden Company". Their search leaves out a job when the employer's
// name has a word of it, unless the job title matches the whole search: "data
// analyst" still finds the analysts at Data Annotation.
import { scrubCompanyMentions } from '@/lib/jobs/company-mask';

type TextQuery<T> = {
  textSearch: (column: string, query: string, options: { type: 'websearch'; config: 'english' }) => T;
  or: (filters: string) => T;
};

/** What was typed, without the characters that would end a quoted filter. */
export function searchText(q: string): string {
  return q.replace(/[\\"]/g, ' ').trim().slice(0, 200);
}

/** Keeps the jobs that match a searchText(). */
export function applyTextSearch<T extends TextQuery<T>>(query: T, text: string, seeCompany: boolean): T {
  if (!text) return query;
  const found = query.textSearch('search_vector', text, { type: 'websearch', config: 'english' });
  if (seeCompany) return found;
  const words = text.split(/\s+/).map(word => word.replace(/^-+/, '')).filter(word => word && word.toLowerCase() !== 'or');
  return found.or(`company.not.wfts(english)."${words.join(' or ')}",title.wfts(english)."${text}"`);
}

/** The titles let through above can name the employer themselves. When the
 *  search does too, the job must still be left out of the answer. */
export function searchNamesEmployer(text: string, company: string | null | undefined): boolean {
  return scrubCompanyMentions(text, company, true) !== text;
}
