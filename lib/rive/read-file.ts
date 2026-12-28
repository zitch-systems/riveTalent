// lib/rive/read-file.ts — turns the CV a member picked into something the AI
// can read. Nothing is stored: the bytes live as long as the request.
import { unzipSync, strFromU8 } from 'fflate';
import { detectMagicMime, MIME_DOC, MIME_DOCX, MIME_PDF } from '@/lib/file-magic';
import type { AiFile } from '@/lib/ai/provider';
import { MAX_CV_BYTES, MAX_CV_PHOTOS, MAX_CV_TEXT, MIN_CV_TEXT } from './types';

export type CvSource = { text: string; files: AiFile[] };

/** The message is written for the member. */
export class CvFileError extends Error {}

const MAX_PAGES = 10;
/** A small zip can unpack to gigabytes. No CV's text comes near this. */
const MAX_UNPACKED = 8 * 1024 * 1024;

function photoMime(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png';
  if (strFromU8(b.subarray(0, 4), true) === 'RIFF' && strFromU8(b.subarray(8, 12), true) === 'WEBP') return 'image/webp';
  return null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (xml: string) => xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, dec, name) => {
  if (name) return ENTITIES[name] ?? whole;
  const code = parseInt(hex ?? dec, hex ? 16 : 10);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
});

/** Word writes a text box twice; Fallback is the copy for old versions. */
function withoutFallbacks(xml: string): string {
  const [first, ...rest] = xml.split('<mc:Fallback>');
  return first + rest.map(part => part.slice(part.indexOf('</mc:Fallback>') + 1 || part.length)).join('');
}

/** The text of a .docx, with its page headers and footers, where many CVs keep
 *  the name and phone number, and the addresses behind its links. */
export function wordText(bytes: Uint8Array): string {
  let unpacked = 0;
  const parts = unzipSync(bytes, {
    filter: part => {
      if (!/^word\/(?:document|header\d*|footer\d*)\.xml$|^word\/_rels\/document\.xml\.rels$/.test(part.name)) return false;
      unpacked += part.originalSize;
      return unpacked <= MAX_UNPACKED;
    },
  });
  if (!parts['word/document.xml']) throw new Error('not a Word file');
  const read = (kind: RegExp) => Object.keys(parts).filter(name => kind.test(name)).sort().map(name =>
    // No pattern may look past the next "<": a file made of open tags would
    // otherwise keep the server busy for minutes.
    [...withoutFallbacks(strFromU8(parts[name]))
      .matchAll(/<w:t(?:\s[^<>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:(?:br|cr)\b[^<>]*\/>|<\/w:p>/g)]
      .map(([tag, text]) => text !== undefined ? decode(text) : tag === '<w:tab/>' ? '\t' : '\n').join(''));
  const rels = parts['word/_rels/document.xml.rels'];
  const links = rels ? [...strFromU8(rels).matchAll(/Target="(https?:[^"]+)"/g)].map(m => decode(m[1])) : [];
  return [...read(/header/), ...read(/document\.xml$/), ...read(/footer/), ...new Set(links)]
    .join('\n').split('\n').map(row => row.trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Opens it, which finds a password or damage, and reads its text unless the
 *  AI does that. */
async function pdfText(bytes: Uint8Array, readsPdf: boolean): Promise<string> {
  // Loaded on demand: the reader is large, and most requests don't need it.
  const { extractText, getDocumentProxy } = await import('unpdf');
  // It takes the bytes over, so it gets a copy.
  const pdf = await getDocumentProxy(bytes.slice());
  if (pdf.numPages > MAX_PAGES) throw new CvFileError(`This file has ${pdf.numPages} pages. Upload only your CV, up to ${MAX_PAGES} pages.`);
  if (readsPdf) return '';
  const { text } = await extractText(pdf, { mergePages: true });
  return text.trim();
}

const enough = (text: string, message: string): CvSource => {
  if (text.length < MIN_CV_TEXT) throw new CvFileError(message);
  return { text: text.slice(0, MAX_CV_TEXT), files: [] };
};

/** `readsPdf`: the active AI takes a PDF itself, layout and scans included. */
export async function readCvFiles(files: File[], readsPdf: boolean): Promise<CvSource> {
  if (files.length === 0) throw new CvFileError('Choose your CV first.');
  if (files.reduce((sum, f) => sum + f.size, 0) > MAX_CV_BYTES) throw new CvFileError('That is over 4 MB. Try a smaller file, or paste the text of your CV.');
  const all = await Promise.all(files.map(async f => new Uint8Array(await f.arrayBuffer())));

  const photos = all.map(photoMime);
  if (photos.every(Boolean)) {
    if (all.length > MAX_CV_PHOTOS) throw new CvFileError(`Add up to ${MAX_CV_PHOTOS} photos.`);
    return { text: '', files: all.map((bytes, i) => ({ mime: photos[i]!, base64: Buffer.from(bytes).toString('base64') })) };
  }
  if (all.length > 1) throw new CvFileError('Choose one file, or only photos.');

  const [bytes] = all;
  const mime = detectMagicMime(bytes);
  if (mime === MIME_DOC) throw new CvFileError('This is an old Word format we can’t read. Save it as PDF or .docx, or paste the text of your CV.');
  if (mime !== MIME_PDF && mime !== MIME_DOCX) throw new CvFileError('Use a PDF, Word (.docx), JPG or PNG file.');

  let text: string;
  try {
    text = mime === MIME_DOCX ? wordText(bytes) : await pdfText(bytes, readsPdf);
  } catch (err) {
    if (err instanceof CvFileError) throw err;
    throw new CvFileError('We could not open this file. It may be damaged or locked with a password. Try saving it again, or paste the text of your CV.');
  }
  if (mime === MIME_PDF && readsPdf) return { text: '', files: [{ mime, base64: Buffer.from(bytes).toString('base64') }] };
  return enough(text, mime === MIME_PDF
    ? 'This PDF is a picture without text. Upload a photo of your CV, or paste the text.'
    : 'We found almost no text in this file. Paste the text of your CV instead.');
}
