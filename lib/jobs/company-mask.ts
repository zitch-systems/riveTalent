// lib/jobs/company-mask.ts — server-side employer-identity masking.
//
// The employer's identity on the job detail page is a subscriber feature:
// only Pro (monthly / annual — both resolve to plan 'pro') and staff admins
// get the real name. For every other requester — anonymous, free, Day Pass —
// the server must not ship the name through ANY channel of the /jobs/[id]
// response: visible DOM text, the <title>/meta description in <head>, the
// JobPosting / BreadcrumbList JSON-LD, the RSC flight payload feeding the
// client islands, or link hrefs whose slug encodes the name.
//
// This replaces the old approach for that page (real name in the SSR HTML,
// hidden by a client-side CSS blur), which hid nothing from anyone who
// looked at the browser tab title, view-source, or the structured data.
// The deliberate SEO cost: crawlers are anonymous, so public copies of the
// page carry the masked name too — same trade the OG share image already
// made (see app/jobs/[id]/layout.tsx), now applied consistently.
import { plainLine } from '@/lib/job-description';

/** Display label rendered in place of the employer name for masked viewers. */
export const HIDDEN_COMPANY_LABEL = 'Hidden Company';

/** What the importers store when a source does not name the employer. */
export const UNNAMED_COMPANY = 'Unknown';

/** Replacement for in-prose mentions, where a neutral noun reads naturally. */
const PROSE_REPLACEMENT = 'the company';

/**
 * Text before a match that puts it at the start of the text, of a line
 * (optionally after a markdown list/heading/quote marker or an opening block
 * tag), or of a sentence. There the replacement is capitalised.
 */
const SENTENCE_START = /(?:^|\n[ \t]*(?:[-*+>#]+[ \t]+|\d+[.)][ \t]+)?|<(?:p|li|h[1-6]|div|br)\b[^>]*>\s*|[.!?]['"\u2019\u201d)\]]*\s+)$/i;

function proseReplacement(whole: string, offset: number): string {
  return SENTENCE_START.test(whole.slice(0, offset)) ? 'The company' : PROSE_REPLACEMENT;
}

/** A space that doesn't break, as job ads in HTML write it. */
const HARD_SPACE = '&nbsp;|&#0*160;|&#x0*a0;';

const LEGAL_SUFFIX = /[,.]?\s+(inc|llc|ltd|limited|gmbh|corp|corporation|co)\.?$/i;

/** What follows the name itself: " - Linkedin", " / Labs" or " (SSG)". */
const BOARD_TAG = /\s+(?:[-–—|/]\s+(?:(?!\s[-–—|/]\s).)*|\([^()]*\))$/;

/** What hiring boards leave on a one-word name: "runway-ml", "togetherai". */
const BOARD_SUFFIX = /^([a-z][a-z0-9]{3,})[-_]?(?:ai|ml|labs|hq|app)$/i;

/** Whether the text uses a word as somebody's name: "at Runway", "Runway is", "Runway's". */
function usedAsName(text: string, word: string): boolean {
  const name = `${word[0].toUpperCase()}${word.slice(1)}`;
  return new RegExp(`\\b(?:at|join|joining|about) ${name}\\b(?! [A-Z])|\\b${name}(?:['\u2018\u2019]s| (?:is|was|has|helps|builds|provides)) `).test(text);
}

/** "SSG" for "Syms Strategic Group, LLC". */
function initials(name: string): string {
  return name.replace(LEGAL_SUFFIX, '').split(/[\s-]+/).map(word => word[0] ?? '').join('').toUpperCase();
}

/**
 * Strips mentions of the employer's name from free-text fields (title,
 * description, requirements, benefits). A masked header over a description
 * that opens with "About Acme, Inc: …" is no mask at all.
 *
 * Deliberately conservative:
 *  - names shorter than 3 chars ("GO", "X") collide with ordinary words far
 *    too often to scrub safely, so they pass through untouched — the header
 *    mask still hides the canonical name;
 *  - matches are word-bounded (company "Acme" leaves "Acmeified" alone), but
 *    a boundary is only anchored against ends that are word characters, since
 *    `\b` next to "." or ")" (e.g. "Acme Inc.") can never match;
 *  - a trailing legal suffix (Inc, LLC, Ltd, …) is also tried without, so a
 *    row stored as "Acme Inc." still scrubs a prose mention of plain "Acme";
 *  - so are a tag that hiring boards add after the name ("Stone - Linkedin")
 *    and a short form in brackets. The name left over is often an ordinary
 *    word, so in running text it counts only with its capital: CLEAR may still
 *    ask for "clear writing". `anyCase` lifts that, for what people type;
 *  - "runway-ml" also hides "Runway", but only in a text that uses the word as
 *    a name, because it is often an ordinary one;
 *  - a name of six letters or more is found with or without its spaces and
 *    hyphens ("Catonetworks" is also "Cato Networks"). Shorter ones aren't:
 *    their letters turn up in ordinary phrases;
 *  - with a capital, such a name also counts inside a longer word: the staff
 *    of Klaviyo are "Klaviyos", and headings run together ("About usAcme Labs").
 */
export function scrubCompanyMentions(text: string, company: string | null | undefined, anyCase = false): string {
  if (!text) return text;
  const name = (company ?? '').trim();
  if (name.length < 3 || name === UNNAMED_COMPANY) return text;

  // Every spelling to look for, and whether it needs its capital.
  const variants = new Map<string, boolean>([[name, false]]);
  const add = (variant: string, needsCapital: boolean) => {
    if (variant.length >= 3 && !variants.has(variant)) variants.set(variant, needsCapital && !anyCase);
  };
  for (let rest = name, tagged = false; ;) {
    const base = rest.replace(LEGAL_SUFFIX, '').trim();
    add(base, tagged);
    const short = base.replace(BOARD_TAG, '').trim();
    if (short === base || short.length < 3) break;
    const inBrackets = /\(([^()]+)\)$/.exec(base)?.[1].trim();
    if (inBrackets && (inBrackets.startsWith(short) || inBrackets === initials(short))) add(inBrackets, true);
    add(short, true);
    [rest, tagged] = [short, true];
  }

  const everyday = BOARD_SUFFIX.exec(name)?.[1];
  if (everyday && usedAsName(text, everyday)) add(everyday, true);

  let out = text;
  for (const [variant, needsCapital] of [...variants].sort((a, b) => b[0].length - a[0].length)) {
    const isName = (match: string) => !needsCapital || match === variant || /^\p{Lu}/u.test(match);
    const letters = variant.replace(/[\s-]+/g, '');
    const spelled = letters.length >= 6 && /^[a-z0-9]+$/i.test(letters)
      ? [...letters].join(`(?:[ \\t\\u00a0-]|${HARD_SPACE})?`)
      : null;
    const escaped = spelled ?? variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/['\u2018\u2019]/g, "(?:['\u2018\u2019]|&#0*39;|&#x0*27;|&apos;|&rsquo;|&lsquo;)")
      .replace(/&(?!(?:#|apos;|rsquo;|lsquo;))/g, '(?:&|&amp;)')
      .replace(/ /g, `(?: |\\u00a0|${HARD_SPACE})`);
    const lead = /^\w/.test(variant) ? '\\b' : '';
    const tail = /\w$/.test(variant) ? '\\b' : '';
    out = out.replace(new RegExp(`${lead}${escaped}${tail}`, 'gi'), (match: string, offset: number, whole: string) =>
      isName(match) ? proseReplacement(whole, offset) : match);
    if (spelled) {
      out = out.replace(new RegExp(`${spelled}(?:n?s|rs?|n?ers?|eers?|i?ans?|ites?)?\\b`, 'gi'), (match: string, offset: number, whole: string) => {
        if (!/^[A-Z]/.test(match)) return match;
        return /[a-z]$/i.test(whole.slice(0, offset)) ? ` ${PROSE_REPLACEMENT}` : proseReplacement(whole, offset);
      });
    }
  }
  return out;
}

/** Skill tags without the ones that name the employer: "Salesforce" on a job there. */
export function publicSkills(skills: string[], company: string | null | undefined): string[] {
  return skills.filter(skill => scrubCompanyMentions(skill, company) === skill);
}

const PRIVATE_CHANNEL_REPLACEMENT = '[application details available after applying]';

/**
 * Removes indirect employer/application disclosures from public job copy.
 * Scraping commonly leaves career-site URLs and recruiter emails in the
 * description even when apply_url and the company header are masked.
 */
export function scrubCompanyIdentity(text: string, company: string | null | undefined): string {
  if (!text) return text;

  // Scrub complete channels before the company name. Otherwise a name inside
  // jobs@company.com is replaced first and the remaining malformed address can
  // evade the email/domain patterns below.
  const out = text
    // ATS feeds often HTML-encode URL separators inside anchor text/hrefs.
    // Decode only channel punctuation so the normal URL/email patterns see
    // the complete value before later description normalization.
    .replace(/(?:&#x2f;|&#47;|&sol;)/gi, '/')
    .replace(/(?:&#x3a;|&#58;|&colon;)/gi, ':')
    .replace(/(?:&#x40;|&#64;|&commat;)/gi, '@')
    .replace(/\bmailto:[^\s<>"')\]]+/gi, PRIVATE_CHANNEL_REPLACEMENT)
    .replace(/\bhttps?:\/\/[^\s<>"')\]]+/gi, PRIVATE_CHANNEL_REPLACEMENT)
    .replace(/\bwww\.[^\s<>"')\]]+/gi, PRIVATE_CHANNEL_REPLACEMENT)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, PRIVATE_CHANNEL_REPLACEMENT)
    .replace(
      /\b(?:[a-z0-9-]+\.)+(?:com|org|net|io|ai|co|jobs|careers|dev)(?:\/[^\s<>"')\]]*)?/gi,
      PRIVATE_CHANNEL_REPLACEMENT,
    )
    .replace(
      /\b(?:https?:\/\/|mailto:)(?=\[application details available after applying\])/gi,
      '',
    );

  return scrubCompanyMentions(out, company);
}

/** A job title that is safe on a page everyone sees. Unlike running text, a
 *  title also loses a one- or two-letter employer name. */
export function publicJobTitle(title: string, company: string | null | undefined): string {
  const scrubbed = scrubCompanyIdentity(plainLine(title), company);
  const name = (company ?? '').trim();
  if (!name || name.length >= 3) return scrubbed;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return scrubbed.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), 'the company');
}
