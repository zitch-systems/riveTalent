/**
 * The page people apply on, from a job's stored apply_url.
 *
 * SmartRecruiters' feed identifies a posting by the address of its API record.
 * That address stays in the table, because the next sync matches rows on it,
 * but a browser that opens it shows raw data.
 */
export function applyPageUrl(applyUrl: string): string;
export function applyPageUrl(applyUrl: string | null | undefined): string | null;
export function applyPageUrl(applyUrl: string | null | undefined): string | null {
  return applyUrl?.replace(
    /^https:\/\/api\.smartrecruiters\.com\/v1\/companies\/([^/?#]+)\/postings\/([^/?#]+).*$/i,
    'https://jobs.smartrecruiters.com/$1/$2',
  ) ?? null;
}
