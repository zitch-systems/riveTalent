import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { wordText } from '@/lib/rive/read-file';
import { cvDocx } from './docx';
import { SAMPLE, SECTIONS } from './sample.fixture';

const part = (bytes: Uint8Array, name: string) => strFromU8(unzipSync(bytes)[name]);

describe('cvDocx', () => {
  const bytes = cvDocx(SAMPLE);
  const text = wordText(bytes);

  it('holds everything, in order', () => {
    const order = ['Ọláyẹmí Ṣadé Testperson', 'Customer Success Manager', 'olayemi@example.test', ...SECTIONS];
    let from = 0;
    for (const word of order) {
      const at = text.indexOf(word, from);
      expect(at, word).toBeGreaterThanOrEqual(0);
      from = at + word.length;
    }
    for (const word of ['+234 800 000 0000', '₦12,000,000', 'Jan 2022 – Present', 'BSc Economics', '<draft & final>', 'Practice Data Course', 'Yorùbá']) {
      expect(text).toContain(word);
    }
    expect(text).not.toMatch(/[•*] ?Looked|- Ran/);
  });

  it('uses real headings, bullets, tab stops and properties', () => {
    const doc = part(bytes, 'word/document.xml');
    for (const style of ['Title', 'Heading1', 'Heading2']) expect(doc).toContain(`<w:pStyle w:val="${style}"/>`);
    expect(doc.match(/<w:numPr>/g)!.length).toBeGreaterThanOrEqual(5);
    expect(part(bytes, 'word/styles.xml')).toContain('<w:tab w:val="right"');
    expect(part(bytes, 'word/numbering.xml')).toContain('w:val="bullet"');
    expect(part(bytes, 'word/styles.xml')).toContain('Calibri');
    expect(part(bytes, 'docProps/core.xml')).toContain('<dc:creator>Ọláyẹmí Ṣadé Testperson</dc:creator>');
    expect(part(bytes, 'word/_rels/document.xml.rels')).toContain('mailto:olayemi@example.test');
  });

  it('removes control characters and never links a script', () => {
    const odd = cvDocx({ name: 'A\u0000\u000b\ud800B', portfolio: 'javascript:alert(1)', summary: 'x\ty' });
    expect(wordText(odd)).toContain('AB');
    expect(part(odd, 'word/_rels/document.xml.rels')).not.toContain('javascript');
  });

  it('builds an empty CV without sections', () => {
    const empty = cvDocx({});
    expect(wordText(empty)).toBe('');
    expect(part(empty, 'word/document.xml')).not.toContain('Heading');
  });
});
