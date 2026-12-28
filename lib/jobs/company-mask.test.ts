import { describe, it, expect } from 'vitest';
import { HIDDEN_COMPANY_LABEL, publicJobTitle, publicSkills, scrubCompanyIdentity, scrubCompanyMentions } from './company-mask';

// These tests pin the server-side employer mask used by /jobs/[id]: for
// non-subscribers the company name must not survive into the description,
// requirements, benefits, or metadata text the page ships.
describe('scrubCompanyMentions', () => {
  it.each(["Kohl’s retail offerings", 'Kohl&#39;s retail offerings', 'Kohl&rsquo;s retail offerings'])(
    'masks typography and HTML variants: %s', text => {
      expect(scrubCompanyMentions(text, "Kohl's")).toBe('The company retail offerings');
    });
  it('masks an encoded ampersand', () => {
    expect(scrubCompanyMentions('Ernst &amp; Young hires', 'Ernst & Young')).toBe('The company hires');
  });
  it('replaces a plain mention', () => {
    expect(scrubCompanyMentions('Acme is hiring a senior engineer.', 'Acme'))
      .toBe('The company is hiring a senior engineer.');
  });

  it('is case-insensitive and replaces every occurrence', () => {
    expect(scrubCompanyMentions('Join ACME. At acme we ship.', 'Acme'))
      .toBe('Join the company. At the company we ship.');
  });

  it('respects word boundaries', () => {
    expect(scrubCompanyMentions('Acmeified pipelines at Acme.', 'Acme'))
      .toBe('Acmeified pipelines at the company.');
  });

  it('escapes regex metacharacters in the name', () => {
    expect(scrubCompanyMentions('Work at Ernst & Young (EY) today', 'Ernst & Young (EY)'))
      .toBe('Work at the company today');
  });

  it('matches a name ending in punctuation (no impossible trailing \\b)', () => {
    expect(scrubCompanyMentions('Acme Inc. builds rockets', 'Acme Inc.'))
      .toBe('The company builds rockets');
  });

  it('also scrubs the base name when the row carries a legal suffix', () => {
    expect(scrubCompanyMentions('About Acme: Acme Inc. is a lab.', 'Acme Inc.'))
      .toBe('About the company: the company is a lab.');
  });

  it('capitalises the replacement at the start of a sentence or line', () => {
    expect(scrubCompanyMentions('We ship. Acme pays well! Acme? Yes. "Acme" is fun.', 'Acme'))
      .toBe('We ship. The company pays well! The company? Yes. "the company" is fun.');
    expect(scrubCompanyMentions('Intro\nAcme builds.\n- Acme benefits\n## Acme\n1. Acme ships', 'Acme'))
      .toBe('Intro\nThe company builds.\n- The company benefits\n## The company\n1. The company ships');
    expect(scrubCompanyMentions('<p>Acme is hiring at Acme</p><li class="x">Acme</li>', 'Acme'))
      .toBe('<p>The company is hiring at the company</p><li class="x">The company</li>');
  });

  it('keeps the lower-case replacement mid-sentence', () => {
    expect(scrubCompanyMentions('Engineers at Acme, Acme and more', 'Acme'))
      .toBe('Engineers at the company, the company and more');
  });

  it('leaves names shorter than 3 chars alone (too collision-prone)', () => {
    const text = 'GO programmers welcome to go far';
    expect(scrubCompanyMentions(text, 'GO')).toBe(text);
  });

  it('passes through empty/absent inputs', () => {
    expect(scrubCompanyMentions('', 'Acme')).toBe('');
    expect(scrubCompanyMentions('hello', null)).toBe('hello');
    expect(scrubCompanyMentions('hello', undefined)).toBe('hello');
    expect(scrubCompanyMentions('hello', '  ')).toBe('hello');
  });

  it('finds a longer name with or without its spaces', () => {
    expect(scrubCompanyMentions('Join Cato Networks now', 'Catonetworks')).toBe('Join the company now');
    expect(scrubCompanyMentions('At Blue-Sky we fly', 'Bluesky')).toBe('At the company we fly');
    expect(scrubCompanyMentions('CatoNetworks grows', 'Cato Networks')).toBe('The company grows');
    // Too short to be safe: these letters turn up in ordinary phrases.
    expect(scrubCompanyMentions('We go at it', 'Goat')).toBe('We go at it');
  });

  it('finds a longer name inside a word, when it has its capital', () => {
    expect(scrubCompanyMentions('We call ourselves Klaviyos.', 'klaviyo')).toBe('We call ourselves the company.');
    expect(scrubCompanyMentions('ArmorCoders believe', 'armorcode')).toBe('The company believe');
    expect(scrubCompanyMentions('About usRuby Labs is a lab', 'Ruby Labs')).toBe('About us the company is a lab');
    expect(scrubCompanyMentions('Share your insights with us', 'Insight')).toBe('Share your insights with us');
  });

  it('finds the name without a tag from the hiring board', () => {
    expect(scrubCompanyMentions('About Stone. Join STONE today.', 'Stone - Linkedin')).toBe('About the company. Join the company today.');
    expect(scrubCompanyMentions('Wolt delivers', 'Wolt – English')).toBe('The company delivers');
    expect(scrubCompanyMentions('At Acme we ship', 'Acme Inc. - Careers')).toBe('At the company we ship');
    expect(scrubCompanyMentions('Grow at Acme', 'Acme - Sales - Linkedin')).toBe('Grow at the company');
    // Only a dash with spaces starts a tag.
    expect(scrubCompanyMentions('A coca plant', 'Coca-Cola')).toBe('A coca plant');
  });

  it('keeps the ordinary word when the name without its tag is one', () => {
    expect(scrubCompanyMentions('CLEAR values clear writing.', 'CLEAR - Corporate')).toBe('The company values clear writing.');
  });

  it('finds the name without its short form in brackets, and the short form', () => {
    expect(scrubCompanyMentions('Syms Strategic Group hires. SSG grows.', 'Syms Strategic Group, LLC (SSG)'))
      .toBe('The company hires. The company grows.');
    expect(scrubCompanyMentions('At Intuitive Surgical, Intuitive robots', 'Intuitive (Intuitive Surgical)'))
      .toBe('At the company, the company robots');
    expect(scrubCompanyMentions('Acme sells in the USA', 'Acme (USA)')).toBe('The company sells in the USA');
  });

  it('exports a non-empty display label', () => {
    expect(HIDDEN_COMPANY_LABEL.length).toBeGreaterThan(0);
  });
});


it('publicSkills drops the tag that names the employer', () => {
  expect(publicSkills(['SQL', 'Salesforce', 'Node.js'], 'Salesforce, Inc.')).toEqual(['SQL', 'Node.js']);
  expect(publicSkills(['SQL', 'Salesforce'], null)).toEqual(['SQL', 'Salesforce']);
});

describe('scrubCompanyIdentity', () => {
  it('removes career URLs, bare domains, and recruiter emails', () => {
    const text = [
      'Apply at https://acme.com/careers/42?ref=board.',
      'Questions: jobs@acme.com or www.acme.io/jobs.',
      'Mirror: careers.acme.jobs/openings/42',
    ].join(' ');
    const result = scrubCompanyIdentity(text, 'Acme');
    expect(result).not.toMatch(/acme\.(com|io|jobs)/i);
    expect(result).not.toContain('jobs@');
    expect(result).not.toContain('https://');
    expect(result).not.toContain('https://[application');
    expect(result).toContain('application details available after applying');
  });

  it('removes HTML-entity-encoded ATS links before rendering', () => {
    const encoded = [
      '<a href="https:&#x2F;&#x2F;www.useacme.com&#x2F;careers&#x2F;42">',
      'https:&#x2F;&#x2F;www.useacme.com&#x2F;careers&#x2F;42</a>',
    ].join('');
    const result = scrubCompanyIdentity(encoded, 'Acme');
    expect(result).not.toMatch(/acme|useacme/i);
    expect(result).not.toContain('https://');
    expect(result).not.toContain('https:&#');
    expect(result).toContain('application details available after applying');
  });

  it('scrubs the company name and mailto links together', () => {
    const result = scrubCompanyIdentity(
      '<a href="mailto:careers@acme.com">Email Acme</a>',
      'Acme',
    );
    expect(result).not.toMatch(/acme/i);
    expect(result).not.toMatch(/careers@/i);
  });
});

describe('an employer the source did not name', () => {
  it('does not take the word "unknown" out of the text', () => {
    expect(scrubCompanyMentions('You enjoy unknown territory.', 'Unknown')).toBe('You enjoy unknown territory.');
  });
});

describe('publicJobTitle', () => {
  it('reads codes before it looks for the employer', () => {
    expect(publicJobTitle('Sales &amp;  Support Lead', 'Acme')).toBe('Sales & Support Lead');
    expect(publicJobTitle('Auditor at Marks &amp; Spencer', 'Marks & Spencer')).toBe('Auditor at the company');
  });
});

describe('names stored the way a hiring board spells them', () => {
  it('hides the everyday name of "runway-ml"', () => {
    expect(scrubCompanyMentions('Runway is an AI research company. Explore Runway’s product.', 'runway-ml')).toBe('The company is an AI research company. Explore the company’s product.');
    expect(scrubCompanyMentions('Why join Together? We build models at Together.', 'togetherai')).toBe('Why join the company? We build models at the company.');
  });
  it('leaves ordinary words alone', () => {
    const text = 'Scale our systems. Senior Customer Success Manager. Work together on the runway.';
    expect(scrubCompanyMentions(text, 'scaleai')).toBe(text);
    expect(scrubCompanyMentions(text, 'customerio')).toBe(text);
    expect(scrubCompanyMentions(text, 'runway-ml')).toBe(text);
  });
});

it('finds a name whose words are held together by a hard space', () => {
  for (const space of ['&nbsp;', '&#160;', '\u00a0']) {
    expect(scrubCompanyMentions(`Join Cato${space}Networks today`, 'Catonetworks')).toBe('Join the company today');
    expect(scrubCompanyMentions(`Join Acme${space}Labs today`, 'Acme Labs')).toBe('Join the company today');
    expect(scrubCompanyMentions(`Join Big${space}&${space}Co today`, 'Big & Co')).toBe('Join the company today');
  }
});
