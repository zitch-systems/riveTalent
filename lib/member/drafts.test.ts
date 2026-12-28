import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubBrowser } from '@/lib/test/browser';
import { claimOldDrafts, MAX_LETTERS, readCvDraft, readLetters, saveCvDraft, saveLetters, type SavedLetter } from './drafts';

const ada = { id: 'ada', name: 'Ada Obi', email: 'ada@example.com' };
const ben = { id: 'ben', name: 'Ben Eze', email: 'ben@example.com' };
const letter = (text: string, savedAt = '2026-12-01T00:00:00Z') =>
  ({ role: 'Designer', company: '', manager: '', tone: 'Concise', points: '', text, savedAt }) as SavedLetter;
const old = {
  'rj44-cv-draft': JSON.stringify({ name: ' ada obi ', email: '', skills: 'SQL' }),
  'rj44-cover-letters': JSON.stringify([letter('Hello\n\nBest,\nAda Obi\nada@example.com'), letter('Best,\nBen Eze\nben@example.com')]),
};

afterEach(() => vi.unstubAllGlobals());

describe('drafts belong to one member', () => {
  it('is not shown to the next person on the browser', () => {
    stubBrowser();
    saveCvDraft(ada.id, { name: 'Ada Obi' });
    saveLetters(ada.id, [letter('Dear team')]);
    expect(readCvDraft(ada)).toEqual({ name: 'Ada Obi' });
    expect(readCvDraft(ben)).toBeNull();
    expect(readLetters(ben)).toEqual([]);
  });

  it('gives a draft stored without an id only to the member named in it', () => {
    stubBrowser({ stored: old });
    expect(readCvDraft(ada)?.skills).toBe('SQL');
    expect(readCvDraft(ben)).toBeNull();
    expect(readLetters(ada)).toHaveLength(1);
    expect(readLetters(ben)).toHaveLength(1);
  });

  it.each([
    ['John', 'John A. Doe', true], ['Okafor John', 'John Okafor', true], ['Zoë Müller', 'zoë müller', true],
    ['Ada Obi', 'Ben Obi', false], ['Ann', 'Anna Obi', false], ['...', 'Ada Obi', false],
  ])('treats a CV by "%s" as the account "%s": %s', (cvName, accountName, shown) => {
    stubBrowser({ stored: { 'rj44-cv-draft': JSON.stringify({ name: cvName, email: 'work@example.com' }) } });
    expect(readCvDraft({ id: 'x', name: accountName, email: 'x@example.com' }) !== null).toBe(shown);
  });

  it('never matches on a missing name or email', () => {
    stubBrowser({ stored: { 'rj44-cv-draft': JSON.stringify({ skills: 'SQL' }) } });
    expect(readCvDraft({ id: 'x', name: '', email: null })).toBeNull();
  });

  it('claims old drafts without replacing newer ones', () => {
    const { localStorage } = stubBrowser({ stored: old });
    saveLetters(ada.id, []); // they deleted their letters since
    claimOldDrafts(ada);
    expect(JSON.parse(localStorage['rj44-cv-draft:ada']).skills).toBe('SQL');
    expect(readLetters(ada)).toEqual([]);
  });

  it(`keeps the ${MAX_LETTERS} newest letters`, () => {
    stubBrowser();
    saveLetters(ada.id, Array.from({ length: MAX_LETTERS + 5 }, (_, i) => letter(`letter ${i}`)));
    expect(readLetters(ada)).toHaveLength(MAX_LETTERS);
    expect(readLetters(ada)[0].text).toBe('letter 0');
  });

  it('says when nothing could be saved', () => {
    stubBrowser();
    vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: () => { throw new Error('quota'); } } });
    expect(saveCvDraft(ada.id, {})).toBe(false);
  });
});
