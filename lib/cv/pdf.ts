// lib/cv/pdf.ts — the CV as a PDF with real, selectable text, written top to
// bottom so applicant tracking systems read it in order. The TrueType fonts are
// embedded whole (they are already subsets) and addressed by glyph number.
import { zlibSync } from 'fflate';
import type { CvDraft } from '@/lib/member/drafts';
import { cvAuthor, cvBlocks, cvTitle, type Block } from './content';

export type CvFonts = { regular: Uint8Array; bold: Uint8Array };

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN_X = 56;
const MARGIN_Y = 52;
const WIDTH = PAGE_W - 2 * MARGIN_X;

const NAVY = '.059 .118 .22';
const BLUE = '.118 .227 .541';
const TEXT = '.122 .161 .216';
const GREY = '.294 .333 .388';
const RULE = '.78 .808 .859';

/** The parts of a TrueType file that the layout and the PDF need. */
function readFont(data: Uint8Array, name: string) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const u16 = (at: number) => view.getUint16(at);
  const i16 = (at: number) => view.getInt16(at);
  const u32 = (at: number) => view.getUint32(at);
  const tables: Record<string, number> = {};
  for (let i = 0; i < u16(4); i++) {
    const at = 12 + 16 * i;
    tables[String.fromCharCode(...data.subarray(at, at + 4))] = u32(at + 8);
  }
  const { head, hhea, hmtx, cmap, 'OS/2': os2 } = tables;

  const glyphs = new Map<number, number>();
  const subtables = Array.from({ length: u16(cmap + 2) }, (_, i) => cmap + u32(cmap + 8 + 8 * i));
  const full = subtables.find((at) => u16(at) === 12);
  const basic = subtables.find((at) => u16(at) === 4);
  if (full !== undefined) {
    for (let i = 0; i < u32(full + 12); i++) {
      const at = full + 16 + 12 * i;
      for (let c = u32(at); c <= u32(at + 4); c++) glyphs.set(c, u32(at + 8) + c - u32(at));
    }
  } else if (basic !== undefined) {
    const n = u16(basic + 6) / 2;
    for (let i = 0; i < n; i++) {
      const at = basic + 14 + 2 * i;
      const end = u16(at);
      const start = u16(at + 2 * n + 2);
      const delta = u16(at + 4 * n + 2);
      const offsetAt = at + 6 * n + 2;
      const offset = u16(offsetAt);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        const found = offset ? u16(offsetAt + offset + 2 * (c - start)) : c;
        if (!offset || found) glyphs.set(c, (found + delta) & 0xffff);
      }
    }
  }

  const scale = 1000 / u16(head + 18);
  const metrics = u16(hhea + 34);
  const width = (glyph: number) => Math.round(u16(hmtx + 4 * Math.min(glyph, metrics - 1)) * scale);
  /** Glyph number to the character it stands for, for the ones written. */
  const used = new Map<number, number>();
  /** Letters the font doesn't have. */
  const missing = new Set<string>();
  const encode = (text: string) => [...text].flatMap((char) => {
    const code = char.codePointAt(0)!;
    const glyph = glyphs.get(code);
    if (!glyph) {
      // A picture or an unusual bullet can go. A letter can't.
      if (/[\p{L}\p{M}\p{N}]/u.test(char)) missing.add(char);
      return [];
    }
    if (!used.has(glyph)) used.set(glyph, code);
    return [glyph];
  });

  return {
    data, name, used, missing, width, encode,
    measure: (text: string, size: number) => encode(text).reduce((sum, g) => sum + width(g), 0) * size / 1000,
    bbox: [36, 38, 40, 42].map((at) => Math.round(i16(head + at) * scale)),
    ascent: Math.round(i16(hhea + 4) * scale),
    descent: Math.round(i16(hhea + 6) * scale),
    capHeight: Math.round((u16(os2) >= 2 ? i16(os2 + 88) : i16(hhea + 4)) * scale),
  };
}
type Font = ReturnType<typeof readFont>;

/** Breaks between words, and inside a word only when it is wider than the line. */
function wrap(text: string, font: Font, size: number, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/ +/)) {
    const joined = line ? `${line} ${word}` : word;
    if (font.measure(joined, size) <= max) { line = joined; continue; }
    if (line) out.push(line);
    line = '';
    for (const char of word) {
      if (line && font.measure(line + char, size) > max) { out.push(line); line = ''; }
      line += char;
    }
  }
  return line ? [...out, line] : out;
}

type Piece = { x: number; text: string; font: 0 | 1; size: number; color: string; href?: string };
type Line = { gap: number; height: number; pieces: Piece[]; rule?: boolean; keepNext?: boolean };

function layout(blocks: Block[], fonts: Font[]): Line[] {
  const lines: Line[] = [];
  const write = (text: string, o: { size: number; color: string; font?: 0 | 1; gap?: number; indent?: number; max?: number; keepNext?: boolean; bullet?: boolean }) => {
    const { size, color, font = 0, gap = 0, indent = 0, max = WIDTH - indent, keepNext, bullet } = o;
    wrap(text, fonts[font], size, max).forEach((part, i) => {
      const pieces: Piece[] = [{ x: indent, text: part, font, size, color }];
      if (bullet && i === 0) pieces.unshift({ x: 2, text: '•', font, size, color });
      lines.push({ gap: i ? 0 : gap, height: size * 1.42, pieces, keepNext });
    });
  };

  blocks.forEach((block, i) => {
    const next = blocks[i + 1]?.type;
    const keepNext = next === 'sub' || next === 'para' || next === 'bullet';
    const after = blocks[i - 1]?.type;
    switch (block.type) {
      case 'name': write(block.text, { size: 21, font: 1, color: NAVY, keepNext: true }); break;
      case 'headline': write(block.text, { size: 12, color: BLUE, gap: 2 }); break;
      case 'section':
        write(block.text, { size: 11.5, font: 1, color: BLUE, gap: 15, keepNext: true });
        lines.push({ gap: 0, height: 7, pieces: [], rule: true, keepNext: true });
        break;
      case 'entry': {
        const size = 9.5;
        const dates = block.dates && fonts[0].measure(block.dates, size) < WIDTH / 2 ? block.dates : '';
        const room = dates ? WIDTH - fonts[0].measure(dates, size) - 14 : WIDTH;
        const first = lines.length;
        write(block.title, { size: 10.5, font: 1, color: NAVY, gap: after === 'section' ? 0 : 8, max: room, keepNext: true });
        if (dates) lines[first].pieces.push({ x: WIDTH - fonts[0].measure(dates, size), text: dates, font: 0, size, color: GREY });
        lines[lines.length - 1].keepNext = keepNext;
        if (block.dates && !dates) write(block.dates, { size, color: GREY, keepNext });
        break;
      }
      case 'sub': write(block.text, { size: 10, color: GREY, keepNext: next === 'para' || next === 'bullet' }); break;
      case 'para': write(block.text, { size: 10, color: TEXT, gap: after === 'section' ? 0 : 3 }); break;
      case 'bullet': write(block.text, { size: 10, color: TEXT, indent: 13, gap: after === 'section' ? 0 : 2, bullet: true }); break;
      case 'contact': {
        const size = 9.5;
        const divider = '  |  ';
        let pieces: Piece[] = [];
        let x = 0;
        let gap = 6;
        const flush = () => { if (pieces.length) lines.push({ gap, height: size * 1.5, pieces }); pieces = []; x = 0; gap = 0; };
        for (const { text, href } of block.items) {
          const w = fonts[0].measure(text, size);
          const d = fonts[0].measure(divider, size);
          if (x && x + d + w > WIDTH) flush();
          if (x) { pieces.push({ x, text: divider, font: 0, size, color: RULE }); x += d; }
          for (const part of wrap(text, fonts[0], size, WIDTH)) {
            if (x && x + fonts[0].measure(part, size) > WIDTH) flush();
            pieces.push({ x, text: part, font: 0, size, color: GREY, href });
            x += fonts[0].measure(part, size);
          }
        }
        flush();
        break;
      }
    }
  });
  return lines;
}

const num = (n: number) => +n.toFixed(2);
const hex = (n: number, digits = 4) => n.toString(16).padStart(digits, '0');
const utf16 = (text: string) => Array.from({ length: text.length }, (_, i) => hex(text.charCodeAt(i))).join('');
const textString = (text: string) => `<feff${utf16(text)}>`;

type Page = { ops: string[]; links: { rect: number[]; url: string }[] };

/** A heading is never left without the line that follows it. */
function paginate(lines: Line[], fonts: Font[]): Page[] {
  const pages: Page[] = [{ ops: [], links: [] }];
  const bottom = PAGE_H - MARGIN_Y;
  let y = MARGIN_Y;
  for (let start = 0; start < lines.length;) {
    let end = start;
    while (lines[end].keepNext && end < lines.length - 1) end++;
    const chunk = lines.slice(start, end + 1);
    start = end + 1;
    const height = chunk.reduce((sum, l) => sum + l.gap + l.height, 0);
    const fresh = () => { pages.push({ ops: [], links: [] }); y = MARGIN_Y; };
    if (y > MARGIN_Y && y + height > bottom) fresh();
    for (const line of chunk) {
      if (y + line.height > bottom) fresh(); // a chunk taller than a page
      if (y > MARGIN_Y) y += line.gap;
      const page = pages[pages.length - 1];
      if (line.rule) page.ops.push(`${RULE} RG .6 w ${MARGIN_X} ${num(PAGE_H - y - 1)} m ${num(PAGE_W - MARGIN_X)} ${num(PAGE_H - y - 1)} l S`);
      // One baseline for the line, so a title and its dates read as one row.
      const base = PAGE_H - y - Math.max(0, ...line.pieces.map((p) => p.size)) * 1.05;
      for (const p of line.pieces) {
        const font = fonts[p.font];
        const x = MARGIN_X + p.x;
        page.ops.push(`BT /F${p.font} ${p.size} Tf ${p.color} rg ${num(x)} ${num(base)} Td <${font.encode(p.text).map((g) => hex(g)).join('')}> Tj ET`);
        if (p.href) page.links.push({ url: p.href, rect: [x, base - p.size * 0.25, x + font.measure(p.text, p.size), base + p.size * 0.85].map(num) });
      }
      y += line.height;
    }
  }
  return pages;
}

export function cvPdf(cv: CvDraft, files: CvFonts): Uint8Array {
  const fonts = [readFont(files.regular, 'NotoSans-Regular'), readFont(files.bold, 'NotoSans-Bold')];
  const pages = paginate(layout(cvBlocks(cv), fonts), fonts);
  const missing = [...new Set(fonts.flatMap((f) => [...f.missing]))];
  if (missing.length > 0) throw Object.assign(new Error(missing.slice(0, 8).join(' ')), { name: 'MissingLetters' });

  const encoder = new TextEncoder();
  const objects: (Uint8Array[])[] = [];
  /** Reserves an object number; `set` fills it in. */
  const reserve = () => objects.push([]);
  const set = (id: number, body: string) => { objects[id - 1] = [encoder.encode(body)]; return id; };
  const add = (body: string) => set(reserve(), body);
  const stream = (data: Uint8Array, extra = '') => {
    const packed = zlibSync(data);
    const id = reserve();
    objects[id - 1] = [encoder.encode(`<< /Length ${packed.length} /Filter /FlateDecode${extra} >>\nstream\n`), packed, encoder.encode('\nendstream')];
    return id;
  };

  const catalog = reserve();
  const tree = reserve();

  // Layout has run, so each font knows every glyph it was asked for.
  const fontIds = fonts.map((f) => {
    const name = `CVSUBS+${f.name}`;
    const file = stream(f.data, ` /Length1 ${f.data.length}`);
    const descriptor = add(`<< /Type /FontDescriptor /FontName /${name} /Flags 32 /FontBBox [${f.bbox.join(' ')}] /ItalicAngle 0 /Ascent ${f.ascent} /Descent ${f.descent} /CapHeight ${f.capHeight} /StemV 80 /FontFile2 ${file} 0 R >>`);
    const glyphs = [...f.used].sort((a, b) => a[0] - b[0]);
    const descendant = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap /Identity /W [${glyphs.map(([g]) => `${g} [${f.width(g)}]`).join(' ')}] >>`);
    const chars = glyphs.map(([g, code]) => `<${hex(g)}> <${utf16(String.fromCodePoint(code))}>`);
    const blocks = Array.from({ length: Math.ceil(chars.length / 100) }, (_, i) => {
      const part = chars.slice(100 * i, 100 * i + 100);
      return `${part.length} beginbfchar\n${part.join('\n')}\nendbfchar`;
    });
    const unicode = stream(encoder.encode(`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`));
    return add(`<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${descendant} 0 R] /ToUnicode ${unicode} 0 R >>`);
  });
  const resources = `<< /Font << ${fontIds.map((id, i) => `/F${i} ${id} 0 R`).join(' ')} >> >>`;

  const pageIds = pages.map((page) => {
    const content = stream(encoder.encode(page.ops.join('\n')));
    const annots = page.links.map((l) => add(`<< /Type /Annot /Subtype /Link /Rect [${l.rect.join(' ')}] /Border [0 0 0] /A << /S /URI /URI (${l.url.replace(/[\\()]/g, '\\$&')}) >> >>`));
    return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources ${resources} /Contents ${content} 0 R /Annots [${annots.map((id) => `${id} 0 R`).join(' ')}] >>`);
  });
  set(tree, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`);
  set(catalog, `<< /Type /Catalog /Pages ${tree} 0 R /Lang (en) /ViewerPreferences << /DisplayDocTitle true >> >>`);
  const info = add(`<< /Title ${textString(cvTitle(cv))} /Author ${textString(cvAuthor(cv))} >>`);

  const chunks: Uint8Array[] = [];
  let length = 0;
  const push = (data: Uint8Array | string) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    chunks.push(bytes);
    length += bytes.length;
  };
  // The second line marks the file as binary.
  push('%PDF-1.7\n');
  push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const offsets = objects.map((parts, i) => {
    const at = length;
    push(`${i + 1} 0 obj\n`);
    parts.forEach(push);
    push('\nendobj\n');
    return at;
  });
  const xref = length;
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`);
  push(`trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  chunks.reduce((at, chunk) => { out.set(chunk, at); return at + chunk.length; }, 0);
  return out;
}
