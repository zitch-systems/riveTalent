import { describe, expect, it } from 'vitest';
import { rebuildSchema } from './schemas';

const rebuilt = (missing: string[]) => rebuildSchema.parse({ headline: '', summary: '', experience: [], skills: [], changes: [], questions: [], missing }).missing;

describe('text that is too long', () => {
  it('ends after a whole word, with an ellipsis', () => {
    const [text] = rebuilt(['word '.repeat(80)]);
    expect(text).toMatch(/^(?:word )+word…$/);
    expect(text.length).toBeLessThanOrEqual(200);
  });
  it('is left alone when it fits', () => {
    expect(rebuilt(['  Basic   SQL ', ' '])).toEqual(['Basic SQL']);
  });
});
