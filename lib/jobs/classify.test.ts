import { describe, expect, it } from 'vitest';
import { categoryFromLabel, guessCategory, guessLevel } from './classify';

describe('guessLevel', () => {
  it.each([
    ['Chief Technology Officer', 'executive'], ['CTO', 'executive'], ['VP, Sales', 'executive'],
    ['Senior Director of Finance', 'executive'], ['Head of People', 'executive'],
    ['Tech Lead', 'lead'], ['Staff Software Engineer', 'lead'], ['Principal Engineer', 'lead'],
    ['Senior Associate', 'senior'], ['Sr. Accountant', 'senior'],
    ['Marketing Intern', 'entry'], ['Junior Designer', 'entry'], ['Data Entry Clerk', 'entry'],
  ])('%s is %s', (title, level) => expect(guessLevel(title)).toBe(level));

  // Each of these used to match a level hidden inside another word.
  it.each(['Medical Doctor', 'Project Coordinator', 'International Sales Manager', 'Internal Auditor',
    'Lead Generation Specialist', 'Staff Accountant', 'Account Executive'])('%s has no level of its own', title =>
    expect(guessLevel(title)).toBe('mid'));
});

describe('categories', () => {
  it('go by whole words', () => {
    expect(guessCategory('Software Engineer', 'We require Go and build for growth.')).toBe('engineering');
    expect(guessCategory('Product Designer', '')).toBe('design');
  });

  it.each([
    ['Software Development', 'engineering'], ['UI/UX', 'design'], ['Human Resources', 'hr'],
    ['Sales / Business', 'sales'], ['Customer Service', 'operations'], ['Required reading', 'other'],
  ])('the label "%s" is %s', (label, category) => expect(categoryFromLabel(label)).toBe(category));
});
