// lib/cv/content.ts — what a CV says, in order, so the preview, the PDF and
// the Word file agree.
import type { CvDraft } from '@/lib/member/drafts';

export type Contact = { text: string; href?: string };
export type Block =
  | { type: 'name' | 'headline' | 'section' | 'sub' | 'para' | 'bullet'; text: string }
  | { type: 'contact'; items: Contact[] }
  | { type: 'entry'; title: string; dates: string };

/** Control characters and lone surrogates break both file formats. */
const clean = (s: string | undefined) => (s ?? '')
  .replace(/\t/g, ' ')
  .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\uFFFE\uFFFF]|\p{Cs}/gu, '')
  .normalize('NFC')
  .trim();
const oneLine = (s: string | undefined) => clean(s).replace(/\s+/g, ' ');

export const lines = (s: string | undefined) => (s ?? '').split(/\r\n?|\n/).map(clean).filter(Boolean);
/** Lines without the bullet someone typed in front of them. */
export const points = (s: string | undefined) => lines(s).map((l) => l.replace(/^(?:[•*]|-(?!\d))\s*/, '')).filter(Boolean);
export const commaList = (s: string | undefined) => (s ?? '').split(',').map(oneLine).filter(Boolean);

function webHref(text: string): string | undefined {
  if (!/^(?:https?:\/\/)?[^\s/:@]+\.[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i.test(text)) return undefined;
  try { return new URL(/^https?:/i.test(text) ? text : `https://${text}`).href; } catch { return undefined; }
}

const dates = (start: string, end: string) => [oneLine(start), oneLine(end)].filter(Boolean).join(' – ');

const described = (s: string): Block[] => {
  const list = points(s);
  return list.map((text) => ({ type: list.length > 1 ? 'bullet' : 'para', text }));
};

export function cvBlocks(cv: CvDraft): Block[] {
  const out: Block[] = [];
  const add = (type: 'name' | 'headline' | 'sub' | 'para', text: string) => { if (text) out.push({ type, text }); };
  const section = (title: string, body: Block[]) => { if (body.length) out.push({ type: 'section', text: title }, ...body); };

  add('name', oneLine(cv.name));
  add('headline', oneLine(cv.headline));
  const email = oneLine(cv.email);
  const contact: Contact[] = [
    { text: email, href: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${encodeURI(email)}` : undefined },
    { text: oneLine(cv.phone) },
    { text: oneLine(cv.location) },
    ...[cv.linkedin, cv.portfolio].map((v) => ({ text: oneLine(v), href: webHref(oneLine(v)) })),
  ].filter((c) => c.text);
  if (contact.length) out.push({ type: 'contact', items: contact });

  section('Summary', lines(cv.summary).map((text) => ({ type: 'para', text })));
  section('Experience', (cv.experience ?? []).flatMap((e): Block[] => {
    const title = oneLine(e.title);
    const company = oneLine(e.company);
    if (!title && !company) return [];
    return [
      { type: 'entry', title: title || company, dates: dates(e.start, e.end) },
      ...(title && company ? [{ type: 'sub' as const, text: company }] : []),
      ...described(e.desc),
    ];
  }));
  section('Education', (cv.education ?? []).flatMap((e): Block[] => {
    const qualification = oneLine(e.qualification);
    const school = oneLine(e.school);
    if (!qualification && !school) return [];
    return [
      { type: 'entry', title: qualification || school, dates: dates(e.start, e.end) },
      ...(qualification && school ? [{ type: 'sub' as const, text: school }] : []),
    ];
  }));
  section('Projects', (cv.projects ?? []).flatMap((p): Block[] => {
    const name = oneLine(p.name);
    const detail = described(p.detail);
    return name ? [{ type: 'entry', title: name, dates: '' }, ...detail] : detail;
  }));
  section('Certificates', points(cv.certificates).map((text) => ({ type: 'bullet', text })));
  for (const [title, list] of [['Skills', commaList(cv.skills)], ['Languages', commaList(cv.languages)]] as const) {
    section(title, list.length ? [{ type: 'para', text: list.join(', ') }] : []);
  }
  return out;
}

export const cvTitle = (cv: CvDraft) => [oneLine(cv.name), 'CV'].filter(Boolean).join(' ');
export const cvAuthor = (cv: CvDraft) => oneLine(cv.name);
