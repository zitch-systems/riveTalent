// lib/member/drafts.ts — the CV and cover letters a member writes.
//
// They are kept only in this browser; we store no copy on the server, though
// Rive AI sends their text to an AI model when the member asks it to. Each is
// stored under the member's id, so the next person on a shared browser never sees
// them, and logging out keeps them for the member's return.
//
// They used to be stored without an id. Such a draft is shown only to the
// member whose name or email is in it.

export type DraftOwner = { id: string; name?: string | null; email?: string | null };

export type CvDraft = {
  name?: string; headline?: string; email?: string; location?: string;
  linkedin?: string; portfolio?: string; summary?: string; skills?: string;
  /** Each line of `desc` is one point. */
  experience?: { title: string; company: string; start: string; end: string; desc: string }[];
  // Later additions: a CV saved before them has none of these.
  phone?: string;
  education?: { qualification: string; school: string; start: string; end: string }[];
  projects?: { name: string; detail: string }[];
  /** One on each line. */
  certificates?: string;
  /** Comma separated, like the skills. */
  languages?: string;
};

export type SavedLetter = {
  role: string; company: string; manager: string; tone: string; points: string;
  text: string;
  /** Also tells one letter from another. */
  savedAt: string;
};

export const MAX_LETTERS = 20;

const CV_KEY = 'rj44-cv-draft';
const LETTERS_KEY = 'rj44-cover-letters';
/** What Rive AI read and found for a member (lib/rive/store.ts). */
export const RIVE_KEY = 'rj44-rive';

const same = (a: unknown, b: unknown) =>
  typeof a === 'string' && typeof b === 'string'
  && a.trim() !== '' && a.trim().toLowerCase() === b.trim().toLowerCase();

/** "John" and "Doe, John A." are one person; "Ada Obi" and "Ben Obi" are not. */
function sameName(a: unknown, b: unknown): boolean {
  const words = (name: unknown) => new Set(typeof name === 'string' ? name.toLowerCase().match(/[\p{L}\p{M}]+/gu) : []);
  const [short, long] = [words(a), words(b)].sort((x, y) => x.size - y.size);
  return short.size > 0 && [...short].every(word => long.has(word));
}

function read(key: string): unknown {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(window.localStorage.getItem(key) ?? 'null'); } catch { return null; }
}

function write(key: string, value: unknown): boolean {
  try { window.localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export function readCvDraft(owner: DraftOwner): CvDraft | null {
  const mine = read(`${CV_KEY}:${owner.id}`) as CvDraft | null;
  if (mine) return mine;
  const old = read(CV_KEY) as CvDraft | null;
  return old && (same(old.email, owner.email) || sameName(old.name, owner.name)) ? old : null;
}

export function saveCvDraft(ownerId: string, cv: CvDraft): boolean {
  return write(`${CV_KEY}:${ownerId}`, cv);
}

/** Newest first. */
export function readLetters(owner: DraftOwner): SavedLetter[] {
  const mine = read(`${LETTERS_KEY}:${owner.id}`);
  if (Array.isArray(mine)) return mine;
  const old = read(LETTERS_KEY);
  // A letter ends with its writer's name and email.
  return Array.isArray(old) && owner.email
    ? old.filter((l: SavedLetter) => typeof l?.text === 'string' && l.text.includes(owner.email!))
    : [];
}

export function saveLetters(ownerId: string, letters: SavedLetter[]): boolean {
  return write(`${LETTERS_KEY}:${ownerId}`, letters.slice(0, MAX_LETTERS));
}

/** Moves drafts stored without an id to their member, before a sign-out clears the old ones. */
export function claimOldDrafts(owner: DraftOwner): void {
  if (!read(`${CV_KEY}:${owner.id}`)) {
    const cv = readCvDraft(owner);
    if (cv) saveCvDraft(owner.id, cv);
  }
  if (!read(`${LETTERS_KEY}:${owner.id}`)) {
    const letters = readLetters(owner);
    if (letters.length) saveLetters(owner.id, letters);
  }
}

/** True for a draft stored under a member's id. */
export function isMemberDraft(key: string): boolean {
  return [CV_KEY, LETTERS_KEY, RIVE_KEY].some(kept => key.startsWith(`${kept}:`));
}

/** Name on the CV Builder's sample CV. "(example)" keeps it from passing as a member's own. */
export const SAMPLE_CV_NAME = 'Ada Obi (example)';

/**
 * True when a CV Builder draft (rj44-cv-draft) holds sample content, not the
 * member's own: the current example, or the "Ada Obi" CV that earlier
 * versions of the builder started every member with and saved on Save CV.
 * The CV Builder labels such a draft as an example; Job Match and AI
 * Interview ignore it, so an invented persona never supplies skills or a role.
 */
export function isSampleCv(cv: { name?: unknown; email?: unknown }): boolean {
  const name = typeof cv.name === 'string' ? cv.name.trim() : '';
  const email = typeof cv.email === 'string' ? cv.email.trim().toLowerCase() : '';
  return name === SAMPLE_CV_NAME || (name === 'Ada Obi' && email === 'ada.obi@gmail.com');
}
