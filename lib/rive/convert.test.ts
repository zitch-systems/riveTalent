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
