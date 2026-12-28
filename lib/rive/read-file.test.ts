import { describe, expect, it, vi } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { readCvFiles, wordText } from './read-file';

const file = (bytes: Uint8Array | string, name = 'cv') => new File([bytes as BlobPart], name);
const word = (parts: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, strToU8(v)])));
const p = (text: string) => `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const body = `Support agent at Example Telecom, answers 40 tickets a day. ${'Handles live chat and email for customers. '.repeat(3)}`;

/** A real PDF with one line of text on each page. */
function pdf(pages: string[]): Uint8Array {
  const objects: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  pages.forEach((text, i) => {
    const stream = `BT /F1 10 Tf 20 700 Td (${text}) Tj ET`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 2000 800] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let out = '%PDF-1.4\n';
  const offsets = objects.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return strToU8(out);
}

// The real module, in a form a test can watch.
vi.mock('unpdf', async real => ({ ...await real<typeof import('unpdf')>() }));

describe('wordText', () => {
  it('reads paragraphs, page header, table cells, tabs and links', () => {
    const text = wordText(word({
      'word/header1.xml': p('Ada &amp; Co'),
      'word/document.xml': `<w:tbl><w:tr><w:tc>${p('Skills')}</w:tc><w:tc>${p('Excel')}</w:tc></w:tr></w:tbl><w:p><w:r><w:t>2020</w:t><w:tab/><w:t>2021</w:t></w:r></w:p>`,
      'word/_rels/document.xml.rels': '<Relationship Target="https://www.linkedin.com/in/example" TargetMode="External"/>',
    }));
    expect(text).toContain('Ada & Co');
    expect(text).toMatch(/Skills\s+Excel\s+2020\t2021/);
    expect(text).toContain('https://www.linkedin.com/in/example');
  });
  it('reads a text box once', () => {
    const text = wordText(word({ 'word/document.xml': `<mc:AlternateContent><mc:Choice>${p('Boxed')}</mc:Choice><mc:Fallback>${p('Boxed')}</mc:Fallback></mc:AlternateContent>` }));
    expect(text.match(/Boxed/g)).toHaveLength(1);
  });
});

describe('readCvFiles', () => {
  it('reads a Word file as text', async () => {
    expect(await readCvFiles([file(word({ 'word/document.xml': p(body) }))], true)).toEqual({ text: body.trim(), files: [] });
  });
  it('hands a PDF over as it is when the AI can read one', async () => {
    const source = await readCvFiles([file(pdf([body]))], true);
    expect(source.files[0].mime).toBe('application/pdf');
  });
  it('takes the text out of a PDF for an AI that cannot', async () => {
    const source = await readCvFiles([file(pdf([body]))], false);
    expect(source.text).toContain('40 tickets a day');
    expect(source.files).toEqual([]);
  });
  it('hands over photos', async () => {
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
    expect((await readCvFiles([file(jpg), file(jpg)], true)).files).toHaveLength(2);
  });
  it.each<[string, () => File[], RegExp]>([
    ['a book', () => [file(pdf(Array.from({ length: 11 }, () => body)))], /11 pages/],
    ['a scan the AI cannot read', () => [file(pdf(['']))], /photo|text/],
    ['a broken PDF', () => [file('%PDF-1.4 nothing here')], /could not open/i],
    ['an old Word file', () => [file(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0]))], /\.docx/],
    ['a zip that is no Word file', () => [file(word({ 'a.txt': 'x' }))], /could not open/i],
    ['an almost empty Word file', () => [file(word({ 'word/document.xml': p('Hi') }))], /almost no text/],
    ['something else', () => [file('hello')], /PDF, Word/],
    ['nothing', () => [], /Choose/],
    ['a huge file', () => [file(new Uint8Array(4 * 1024 * 1024 + 1))], /4 MB/],
    ['five photos', () => Array.from({ length: 5 }, () => file(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))), /4 photos/],
  ])('explains what to do about %s', async (_name, files, message) => {
    await expect(readCvFiles(files(), false)).rejects.toThrow(message);
  });
});

describe('files made to keep the server busy', () => {
  const quick = (xml: string) => { const t0 = performance.now(); wordText(word({ 'word/document.xml': xml })); return performance.now() - t0; };
  it.each([['<w:t '], ['<w:br '], ['<mc:Fallback>']])('reads a Word file full of %s in no time', tag => {
    expect(quick(tag.repeat(300_000))).toBeLessThan(1_500);
  });
  it('reads a Word file full of spaces in no time', () => {
    expect(quick(p(' '.repeat(2_000_000)))).toBeLessThan(1_500);
  });
  it('gives a PDF to an AI that reads PDFs without reading its text first', async () => {
    const text = vi.spyOn(await import('unpdf'), 'extractText');
    expect((await readCvFiles([file(pdf([body]))], true)).files).toHaveLength(1);
    expect(text).not.toHaveBeenCalled();
  });
});
