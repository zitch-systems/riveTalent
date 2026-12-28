// lib/cv/download.ts — saves the CV to the member's device (browser only).
// The builders and fonts load on demand, so the page stays light.
import type { CvDraft } from '@/lib/member/drafts';

const TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

async function font(weight: 'Regular' | 'Bold'): Promise<Uint8Array> {
  const res = await fetch(`/fonts/cv/NotoSans-${weight}.ttf`);
  if (!res.ok) throw new Error(`font ${weight}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function build(cv: CvDraft, format: keyof typeof TYPES): Promise<Uint8Array> {
  if (format === 'docx') return (await import('./docx')).cvDocx(cv);
  const [{ cvPdf }, regular, bold] = await Promise.all([import('./pdf'), font('Regular'), font('Bold')]);
  return cvPdf(cv, { regular, bold });
}

export function cvFileName(name: string | undefined, format: keyof typeof TYPES): string {
  const safe = (name ?? '').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^\.+/, '').slice(0, 80).trim();
  return `${safe ? `${safe} ` : ''}CV.${format}`;
}

export async function downloadCv(cv: CvDraft, format: keyof typeof TYPES): Promise<void> {
  const data = await build(cv, format);
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: TYPES[format] }));
  const link = document.createElement('a');
  link.href = url;
  link.download = cvFileName(cv.name, format);
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Some phones read the file only after the click has returned.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
