import { describe, expect, it } from 'vitest';
import { sampleProfile } from '@/lib/test/rive';
import { applyRebuild, cvToProfile, profileToCv } from './convert';
import { profileSchema } from './schemas';

describe('profileToCv', () => {
  it('fills the CV Builder, one point on each line', () => {
    const cv = profileToCv(sampleProfile({ certificates: ['A', 'B'] }));
    expect(cv.experience![0]).toEqual({ title: 'Support Agent', company: 'Example Telecom', start: 'Jan 2022', end: 'Present', desc: 'Answer 40 tickets a day in Zendesk\nTrain new agents' });
    expect(cv).toMatchObject({ skills: 'Zendesk, Live chat, Excel', languages: 'English, Yoruba', certificates: 'A\nB', phone: '+234 800 000 0000' });
  });
});

describe('cvToProfile', () => {
  it('goes there and back without a loss', () => {
    const cv = profileToCv(sampleProfile());
    expect(profileToCv(cvToProfile(cv, sampleProfile()))).toEqual(cv);
  });
  it('makes a complete profile from an old draft with few fields', () => {
    const profile = cvToProfile({ name: 'A', headline: 'Writer', skills: 'SEO, , Editing', experience: [{ title: '', company: '', start: '', end: '', desc: '' }] }, null);
    expect(profileSchema.safeParse(profile).success).toBe(true);
    expect(profile).toMatchObject({ skills: ['SEO', 'Editing'], experience: [], roles: ['Writer'] });
  });
  it('works out the years from the job dates, without counting time twice', () => {
    const years = (rows: [string, string][]) => cvToProfile({ experience: rows.map(([start, end]) => ({ title: 'T', company: 'C', start, end, desc: '' })) }, null).years;
    const now = new Date().getFullYear();
    expect(years([['2010', '2014'], ['March 2012', 'Jan 2016']])).toBe(6);
    expect(years([['01/2015', '01/2018'], ['2019-01', '2020-01']])).toBe(4);
    expect(years([[`Jan ${now - 3}`, 'Present']])).toBe(3);
    expect(years([['', ''], ['some time ago', 'later']])).toBe(0);
  });
  it('keeps long points whole and splits skills however they are listed', () => {
    const long = 'Looked after customers. '.repeat(40).trim();
    const profile = cvToProfile({ skills: 'Excel; Word; PowerPoint\nTyping, Filing', experience: [{ title: 'T', company: 'C', start: '', end: '', desc: [long, ...Array.from({ length: 20 }, (_, i) => `Point ${i}`)].join('\n') }] }, null);
    const sent = profileSchema.parse(profile);
    expect(sent.skills).toEqual(['Excel', 'Word', 'PowerPoint', 'Typing', 'Filing']);
    expect(sent.experience[0].bullets).toHaveLength(21);
    expect(sent.experience[0].bullets[0]).toBe(long);
  });
  it('removes the bullet signs people type', () => {
    expect(cvToProfile({ experience: [{ title: 'T', company: 'C', start: '', end: '', desc: '• One\n- Two\n\n* Three' }] }, null).experience[0].bullets).toEqual(['One', 'Two', 'Three']);
  });
});

it('applyRebuild changes the words and keeps the facts', () => {
  const profile = sampleProfile();
  const cv = applyRebuild(profileToCv(profile), { headline: 'New', summary: 'Better', experience: [{ bullets: ['X', 'Y'] }, { bullets: ['Z'] }], skills: ['Excel', 'Zendesk'], changes: [], questions: [], missing: [] });
  expect(cv).toMatchObject({ name: profile.name, headline: 'New', summary: 'Better', skills: 'Excel, Zendesk', phone: profile.phone });
  expect(cv.experience!.map(e => [e.company, e.desc])).toEqual([['Example Telecom', 'X\nY'], ['Example Hotel', 'Z']]);
});

describe('applyRebuild, when the member went on writing in the meantime', () => {
  const before = profileToCv(sampleProfile());
  const rebuild = { headline: 'New', summary: 'Better', experience: [{ bullets: ['X', 'Y'] }, { bullets: ['Z'] }], skills: ['Excel', 'Zendesk'], changes: [], questions: [], missing: [] };
  const [first, second] = before.experience!;
  it('adds their new points and skills to the rebuilt ones', () => {
    const now = { ...before, skills: `${before.skills}, Intercom`, experience: [{ ...first, desc: `${first.desc}\nReply within 5 minutes` }, second] };
    const cv = applyRebuild(now, rebuild, before);
    expect(cv.experience!.map(e => e.desc)).toEqual(['X\nY\nReply within 5 minutes', 'Z']);
    expect(cv.skills).toBe('Excel, Zendesk, Intercom');
  });
  it('keeps a summary or headline they changed', () => {
    expect(applyRebuild({ ...before, summary: 'My own' }, rebuild, before)).toMatchObject({ summary: 'My own', headline: 'New' });
  });
  it('finds the same jobs again when one was added, moved or taken out', () => {
    const added = { title: 'Volunteer', company: 'Example Club', start: '2019', end: '2020', desc: 'Helped' };
    expect(applyRebuild({ ...before, experience: [added, second, first] }, rebuild, before).experience!.map(e => e.desc)).toEqual(['Helped', 'Z', 'X\nY']);
    expect(applyRebuild({ ...before, experience: [second] }, rebuild, before).experience!.map(e => e.desc)).toEqual(['Z']);
  });
});
