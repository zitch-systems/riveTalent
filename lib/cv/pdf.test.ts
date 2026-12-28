import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { extractText, getDocumentProxy } from 'unpdf';
import { cvPdf } from './pdf';
import { SAMPLE, SECTIONS } from './sample.fixture';

const font = (weight: string) => new Uint8Array(readFileSync(`public/fonts/cv/NotoSans-${weight}.ttf`));
const fonts = { regular: font('Regular'), bold: font('Bold') };

async function read(cv: Parameters<typeof cvPdf>[0]) {
  const pdf = await getDocumentProxy(await cvPdf(cv, fonts));
  const { text } = await extractText(pdf, { mergePages: false });
  return { pdf, pages: text, text: text.join('\n').normalize('NFC') };
}

describe('cvPdf', () => {
  it('is real text, top to bottom, with special letters', async () => {
    const { pdf, text } = await read(SAMPLE);
    expect(pdf.numPages).toBe(1);
    let from = 0;
    for (const word of ['Ọláyẹmí Ṣadé Testperson', 'olayemi@example.test', ...SECTIONS]) {
      const at = text.indexOf(word, from);
      expect(at, word).toBeGreaterThanOrEqual(0);
      from = at + word.length;
    }
    expect(text).toMatch(/Customer Success Manager +Jan 2022 – Present\n/);
    for (const word of ['₦12,000,000', 'Jan 2022 – Present', '<draft & final>', 'Yorùbá']) expect(text).toContain(word);
  });

  it('has links, a title, an author and a language', async () => {
    const { pdf } = await read(SAMPLE);
    const links = (await (await pdf.getPage(1)).getAnnotations()).map((a: { url?: string }) => a.url);
    expect(links).toEqual(['mailto:olayemi@example.test', 'https://linkedin.com/in/example-test', 'https://portfolio.example.test/']);
    const { info } = await pdf.getMetadata() as { info: Record<string, string> };
    expect(info.Title).toBe('Ọláyẹmí Ṣadé Testperson CV');
    expect(info.Author).toBe('Ọláyẹmí Ṣadé Testperson');
    expect(info.Language).toBe('en');
  });

  it('breaks a long CV into pages, keeping each heading with its text', async () => {
    const role = (n: number) => ({ title: `Role number ${n}`, company: `Company ${n}`, start: '2000', end: '2001', desc: `First point of ${n}\nSecond point\nThird point` });
    for (const count of [9, 10, 11, 12, 25]) {
      const { pdf, pages, text } = await read({ name: 'Long Testperson', experience: Array.from({ length: count }, (_, i) => role(i + 1)) });
      expect(pdf.numPages).toBeGreaterThan(count > 20 ? 2 : 0);
      expect(text).toContain(`Role number ${count}`);
      for (const page of pages) {
        for (const [, n] of page.matchAll(/Role number (\d+)\b/g)) expect(page).toContain(`First point of ${n}`);
      }
    }
  });

  it('wraps a very long word instead of losing it', async () => {
    const { text } = await read({ summary: 'a'.repeat(400) });
    expect(text.replace(/\s/g, '')).toContain('a'.repeat(400));
  });

  it('builds an empty CV', async () => {
    const { pdf, text } = await read({});
    expect(pdf.numPages).toBe(1);
    expect(text.trim()).toBe('');
  });
});

describe('letters the PDF font does not have', () => {
  const withSummary = (summary: string) => ({ ...SAMPLE, summary });
  it('says so instead of printing question marks', () => {
    for (const text of ['Опыт работы', 'خبرة في العمل', 'የስራ ልምድ', '漢']) {
      expect(() => cvPdf(withSummary(text), fonts)).toThrow(expect.objectContaining({ name: 'MissingLetters' }));
    }
  });
  it('leaves out pictures and signs, which nobody misses', async () => {
    const { text } = await read(withSummary('\u{1F4E7} Answers every email \u27a2 fast'));
    expect(text).toContain('Answers every email');
    expect(text).not.toContain('?');
  });
});
