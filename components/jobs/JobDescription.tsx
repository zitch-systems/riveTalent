// components/jobs/JobDescription.tsx
//
// Safe renderer for job descriptions. Sources hand us three shapes:
// plaintext with line breaks, light markdown ("## About the role",
// "- item", "**bold**", "[text](url)") and HTML, which
// normalizeJobDescription flattens to plaintext first.
//
// Everything is emitted as React elements: no HTML strings and no
// dangerouslySetInnerHTML. Links render only for http(s) and mailto targets
// (isSafeOpenUrl); anything else falls back to its label text. Text that the
// employer mask scrubbed ("[application details available after applying]")
// renders as a quiet inline note instead of broken link syntax.
//
// Server-safe: no hooks and no client state, so the description ships in the
// initial HTML for crawlers. Regexes are built from strings because the
// project targets ES2017 and TypeScript rejects named groups in literals.
import { Fragment, type ReactNode } from 'react';
import { normalizeJobDescription } from '@/lib/job-description';
import { isSafeOpenUrl } from '@/lib/safe-url';
import { cn } from '@/lib/utils';

type Block =
  | { kind: 'h'; level: 3 | 4; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[]; start: number }
  | { kind: 'quote'; lines: string[] }
  | { kind: 'code'; text: string }
  | { kind: 'hr' };

const ATX_RE = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET_RE = /^[-*+•·●▪◦‣]\s+(.+)$/;
const ORDERED_RE = /^(\d{1,3})[.)]\s+(.+)$/;
const HR_RE = /^(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/;
const QUOTE_RE = /^>\s?(.*)$/;
const FENCE_RE = /^(?:```|~~~)/;
const BOLD_LINE_RE = /^(?:\*\*([^*\n]{1,80})\*\*|__([^_\n]{1,80})__)\s*[:：]?$/;

// A first heading that only repeats the page's own "About the role" section
// title is dropped so the section does not open with a duplicate.
const DUPLICATE_LEADS = new Set([
  'about the role', 'about this role', 'about the job', 'about this job',
  'job description', 'description', 'the role',
]);

/** Plaintext heading heuristic kept from the original renderer: a short
 *  line ending in a colon, or a short ALL CAPS line. */
function isPlainHeading(line: string): boolean {
  if (line.length > 60) return false;
  if (/[:：]$/.test(line)) return true;
  return line === line.toUpperCase() && /[A-Z]/.test(line) && line.split(' ').length <= 6;
}

function stripHeadingColon(text: string): string {
  return text.replace(/[:：]\s*$/, '').trim();
}

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  const st: {
    para: string[];
    list: { kind: 'ul' | 'ol'; items: string[]; start: number } | null;
    quote: string[];
    fence: string[] | null;
  } = { para: [], list: null, quote: [], fence: null };

  const flushPara = () => {
    const text = st.para.join(' ').trim();
    if (text) blocks.push({ kind: 'p', text });
    st.para = [];
  };
  const flushList = () => {
    const list = st.list;
    if (list && list.items.length) {
      blocks.push(list.kind === 'ul'
        ? { kind: 'ul', items: list.items }
        : { kind: 'ol', items: list.items, start: list.start });
    }
    st.list = null;
  };
  const flushQuote = () => {
    if (st.quote.some(l => l.trim())) blocks.push({ kind: 'quote', lines: st.quote });
    st.quote = [];
  };
  const flushAll = () => { flushPara(); flushList(); flushQuote(); };

  for (const raw of lines) {
    const line = raw.trim();

    if (st.fence) {
      if (FENCE_RE.test(line)) {
        blocks.push({ kind: 'code', text: st.fence.join('\n') });
        st.fence = null;
      } else {
        st.fence.push(raw.replace(/\s+$/, ''));
      }
      continue;
    }

    if (!line) { flushAll(); continue; }
    if (FENCE_RE.test(line)) { flushAll(); st.fence = []; continue; }
    // Rules before bullets: "- - -" and "* * *" are rules, not list items.
    if (HR_RE.test(line)) { flushAll(); blocks.push({ kind: 'hr' }); continue; }

    const atx = line.match(ATX_RE);
    if (atx) {
      flushAll();
      const text = stripHeadingColon(atx[2]);
      if (text) blocks.push({ kind: 'h', level: atx[1].length <= 2 ? 3 : 4, text });
      continue;
    }

    const quote = line.match(QUOTE_RE);
    if (quote) { flushPara(); flushList(); st.quote.push(quote[1]); continue; }
    flushQuote();

    const bullet = line.match(BULLET_RE);
    const ordered = bullet ? null : line.match(ORDERED_RE);
    if (bullet || ordered) {
      flushPara();
      const kind = bullet ? 'ul' : 'ol';
      if (st.list && st.list.kind !== kind) flushList();
      if (!st.list) st.list = { kind, items: [], start: ordered ? parseInt(ordered[1], 10) || 1 : 1 };
      st.list.items.push(bullet ? bullet[1] : (ordered as RegExpMatchArray)[2]);
      continue;
    }

    const boldLine = line.match(BOLD_LINE_RE);
    if (boldLine || isPlainHeading(line)) {
      flushAll();
      const text = stripHeadingColon(boldLine ? (boldLine[1] ?? boldLine[2] ?? '') : line);
      if (text) blocks.push({ kind: 'h', level: 3, text });
      continue;
    }

    flushList();
    st.para.push(line);
  }

  if (st.fence) blocks.push({ kind: 'code', text: st.fence.join('\n') });
  flushAll();
  return blocks;
}

/* ── Inline ─────────────────────────────────────────────────────────────── */

const SCRUBBED = String.raw`\[application details available after applying\]`;

// One alternation, tried left to right at each position. Named groups say
// which construct matched.
const INLINE_SOURCE = [
  String.raw`\\(?<esc>[\\\x60*_{}\[\]()#+\-.!>~|])`,
  String.raw`\x60(?<code>[^\x60\n]+)\x60`,
  String.raw`!\[(?<img>[^\]\n]*)\]\([^)\n]*\)`,
  String.raw`\[(?<scrubLabel>[^\]\n]+)\]\(\s*${SCRUBBED}\s*\)`,
  String.raw`\[(?<label>[^\]\n]+)\]\(\s*<?(?<href>(?:[^\s()<>]|\([^\s()<>]*\))+)>?(?:\s+"[^"\n]*")?\s*\)`,
  String.raw`<(?<auto>(?:https?:\/\/|mailto:)[^\s<>]+)>`,
  String.raw`(?<scrub>${SCRUBBED})`,
  String.raw`\*\*(?<strong>(?=\S)[^\n]*?\S)\*\*`,
  String.raw`__(?<strong2>(?=\S)[^\n]*?\S)__(?!\w)`,
  String.raw`\*(?<em>(?=[^\s*])[^*\n]*?[^\s*])\*(?![\w*])`,
  String.raw`_(?<em2>(?=[^\s_])[^_\n]*?[^\s_])_(?!\w)`,
  String.raw`(?<url>https?:\/\/[^\s<>()\[\]"']*[^\s<>()\[\]"'.,;:!?])`,
].join('|');

const MAX_DEPTH = 4;

function ScrubbedNote() {
  return (
    <span className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-[0.9em] text-ink-3 ring-1 ring-inset ring-line">
      application details available after applying
    </span>
  );
}

function SafeLink({ href, children }: { href: string; children: ReactNode }) {
  const url = href.trim();
  if (!isSafeOpenUrl(url)) return <>{children}</>;
  if (/^mailto:/i.test(url)) return <a href={url}>{children}</a>;
  return (
    <a href={url} target="_blank" rel="nofollow noopener noreferrer ugc">
      {children}
    </a>
  );
}

function renderInline(src: string, depth = 0): ReactNode[] {
  if (!src) return [];
  if (depth > MAX_DEPTH) return [src];

  const re = new RegExp(INLINE_SOURCE, 'g');
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(src)) !== null) {
    const g = m.groups ?? {};
    const start = m.index;
    // Intraword markers (snake_case, file*name*) stay literal. Checked here
    // rather than with a lookbehind so the pattern works on every runtime.
    if ((g.em !== undefined || g.em2 !== undefined || g.strong2 !== undefined)
      && start > 0 && /[\w*]/.test(src[start - 1])) {
      re.lastIndex = start + 1;
      continue;
    }

    if (start > last) out.push(src.slice(last, start));
    last = start + m[0].length;
    const key = `m${n++}`;

    if (g.esc !== undefined) out.push(g.esc);
    else if (g.code !== undefined) out.push(<code key={key}>{g.code}</code>);
    else if (g.img !== undefined) { if (g.img) out.push(g.img); }
    else if (g.scrubLabel !== undefined) {
      out.push(<Fragment key={key}>{renderInline(g.scrubLabel, depth + 1)} <ScrubbedNote /></Fragment>);
    }
    else if (g.label !== undefined) {
      out.push(<SafeLink key={key} href={g.href ?? ''}>{renderInline(g.label, depth + 1)}</SafeLink>);
    }
    else if (g.auto !== undefined) out.push(<SafeLink key={key} href={g.auto}>{g.auto}</SafeLink>);
    else if (g.scrub !== undefined) out.push(<ScrubbedNote key={key} />);
    else if (g.strong !== undefined || g.strong2 !== undefined) {
      out.push(<strong key={key}>{renderInline((g.strong ?? g.strong2) as string, depth + 1)}</strong>);
    }
    else if (g.em !== undefined || g.em2 !== undefined) {
      out.push(<em key={key}>{renderInline((g.em ?? g.em2) as string, depth + 1)}</em>);
    }
    else if (g.url !== undefined) out.push(<SafeLink key={key} href={g.url}>{g.url}</SafeLink>);
    else out.push(m[0]);
  }

  if (last < src.length) out.push(src.slice(last));
  return out;
}

/** Inline markdown (bold, links, code) for short strings such as
 *  requirement and benefit items. */
export function InlineMarkdown({ text }: { text: string }) {
  return <>{renderInline(text)}</>;
}

/* ── Blocks ─────────────────────────────────────────────────────────────── */

export function JobDescription({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(normalizeJobDescription(text ?? ''));
  const first = blocks[0];
  if (first && first.kind === 'h' && DUPLICATE_LEADS.has(first.text.toLowerCase().replace(/[.]$/, '').trim())) {
    blocks.shift();
  }

  return (
    <div className={cn('job-prose', className)}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'h':
            return b.level === 3
              ? <h3 key={i}>{renderInline(b.text)}</h3>
              : <h4 key={i}>{renderInline(b.text)}</h4>;
          case 'p':
            return <p key={i}>{renderInline(b.text)}</p>;
          case 'ul':
            return <ul key={i}>{b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}</ul>;
          case 'ol':
            return (
              <ol key={i} start={b.start !== 1 ? b.start : undefined}>
                {b.items.map((it, j) => <li key={j}>{renderInline(it)}</li>)}
              </ol>
            );
          case 'quote':
            return (
              <blockquote key={i}>
                {b.lines.filter(l => l.trim()).map((l, j) => <p key={j}>{renderInline(l)}</p>)}
              </blockquote>
            );
          case 'code':
            return (
              <pre key={i} className="mb-4 overflow-x-auto rounded-md bg-surface-2 p-3 text-[13px] leading-relaxed text-ink-2">
                <code className="!bg-transparent !p-0">{b.text}</code>
              </pre>
            );
          case 'hr':
            return <hr key={i} />;
          default:
            return null;
        }
      })}
    </div>
  );
}
