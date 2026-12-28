import { describe, expect, it } from 'vitest';
import { categoryFor, guessCategory, guessLevel, guessType } from './classify';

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
  ])('the label "%s" is %s', (label, category) => expect(categoryFor('', label)).toBe(category));

  // Titles from the live site. All but the last few were filed under "Other".
  it.each([
    ['Senior Engineering Manager, Platform', 'engineering'], ['Member of Technical Staff', 'engineering'],
    ['Customer Service - Self Storage Manager', 'operations'], ['Technical Program Manager', 'operations'],
    ['Executive Assistant', 'operations'], ['Director of Data Science and Bioinformatics', 'data'],
    ['Data Engineering Manager', 'data'], ['Retail Analytics Manager - Grocery', 'data'],
    ['Director of Financial Planning & Analysis', 'finance'], ['Accounts Payable Analyst', 'finance'],
    ['Enterprise Account Director, New Business', 'sales'], ['Consultor(a) Comercial Externo', 'sales'],
    ['Enterprise Account Exec, Cybersecurity (Financial Services)', 'sales'],
    ['HRBP', 'hr'], ['Recruiting Coordinator', 'hr'], ['Associate Counsel', 'legal'], ['Compliance Analyst', 'legal'],
    ['Senior Growth Manager', 'marketing'], ['Creative Director', 'design'], ['Senior Digital Designer', 'design'],
    // A role in software stays there, whatever the team it works for.
    ['Software Engineer, Billing Agents', 'engineering'], ['Senior Security Compliance Engineer', 'engineering'],
    ['Senior Software Engineer (Frontend), Communications', 'engineering'],
    // Words that only look like a category.
    ['Live Casino Dealer – up to $23/hr (Tips)', 'other'], ['Mobile Fleet Diesel Technician', 'other'],
    ['Mechanical Designer', 'other'], ['Registered Nurse', 'other'],
  ])('"%s" is %s', (title, category) => expect(guessCategory(title, '')).toBe(category));

  it('take the title before the tags of a feed', () => {
    expect(categoryFor('Senior Data Engineer', 'Remote, IT')).toBe('data');
    expect(categoryFor('Teamleiter', 'Remote, Customer Service')).toBe('operations');
  });
});

describe('guessType', () => {
  it.each([
    ['FullTime', 'full-time'], ['PartTime', 'part-time'], ['part_time', 'part-time'], ['Contractor', 'contract'],
    ['Temporary', 'contract'], ['Freelance', 'freelance'], ['intern', 'internship'], ['permanent', 'full-time'], ['', 'full-time'],
  ])('the label "%s" is %s', (label, type) => expect(guessType(label)).toBe(type));

  it.each([
    ['Software Engineering Intern (Summer 2026)', 'internship'], ['Working Student - IT Support', 'internship'],
    ['Security Guard Part Time & On-Call', 'part-time'], ['Principal Engineer - Full or Part Time', 'full-time'],
    ['Maths Specialist - Freelance AI Trainer Project', 'freelance'], ['Group Financial Controller (6-month contract)', 'contract'],
    ['Retail Development Manager (Fixed-Term Contract)', 'contract'], ['Interior Designer - 6 Month Contract', 'contract'],
    ['Contract Review Attorney', 'full-time'], ['Senior Utility Contracts Manager', 'full-time'],
    ['International Sales Manager', 'full-time'], ['Internal Auditor', 'full-time'],
  ])('the title "%s" is %s', (title, type) => expect(guessType('', title)).toBe(type));
});
