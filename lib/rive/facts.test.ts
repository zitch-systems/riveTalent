import { describe, expect, it } from 'vitest';
import { factsOnly, profileText, sentencesWithFacts, skillsInCv } from './facts';
import { sampleProfile } from '@/lib/test/rive';

const cv = profileText(sampleProfile());

describe('factsOnly', () => {
  it('keeps points whose numbers and tools are in the CV', () => {
    expect(factsOnly(['Answered 40 tickets a day in Zendesk', 'Trained four new agents'], cv)).toHaveLength(2);
  });
  it('drops a number the CV does not have', () => {
    expect(factsOnly(['Cut waiting time by 35%', 'Answered 40 tickets a day'], cv)).toEqual(['Answered 40 tickets a day']);
  });
  it('reads 1,200 and 1200 as the same number, and 4 as not part of 40', () => {
    expect(factsOnly(['Handled 1,200 calls'], 'Took 1200 calls')).toHaveLength(1);
    expect(factsOnly(['Led 4 people'], 'Answered 40 tickets')).toHaveLength(0);
  });
  it('drops a well-known tool the CV does not name', () => {
    expect(factsOnly(['Kept customer records in Salesforce'], cv)).toEqual([]);
  });
});

it('skillsInCv keeps skills the CV shows, however they are written', () => {
  expect(skillsInCv(['zendesk', 'Customer service', 'Python', 'Live-chat'], cv)).toEqual(['zendesk', 'Customer service', 'Live-chat']);
});

it('sentencesWithFacts takes out the sentence with the invented number only', () => {
  expect(sentencesWithFacts('I answered 40 tickets a day. I raised sales by 90%. I work in WAT.', cv))
    .toBe('I answered 40 tickets a day. I work in WAT.');
});
