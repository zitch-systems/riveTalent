import { describe, expect, it } from 'vitest';
import { canApplyFrom, hiringFromJob, hiringFromLocation, hiringLabel, openToCode, OPEN_TO_COUNTRIES, jobHiring, placeInTitle } from './hiring-countries';
import { AFRICA_CODES, countryName } from './hiring-geo';

const read = (location: string | null) => hiringFromLocation(location);

describe('hiringFromLocation', () => {
  // The most common location texts on the site today.
  it.each<[string, string[] | null]>([
    ['Remote, US', ['US']],
    ['US', ['US']],
    ['United States', ['US']],
    ['USA', ['US']],
    ['Remote - USA', ['US']],
    ['New York, NY, US', ['US']],
    ['Remote - United States', ['US']],
    ['Atlanta, GA, US', ['US']],
    ['TX, US', ['US']],
    ['CA, US', ['US']],
    ['United States (Remote)', ['US']],
    ['Remote US', ['US']],
    ['US Remote', ['US']],
    ['Remote (US)', ['US']],
    ['Los Angeles, CA', ['US']],
    ['Seattle, Washington', ['US']],
    ['England', ['GB']],
    ['United Kingdom', ['GB']],
    ['UK', ['GB']],
    ['London', ['GB']],
    ['India', ['IN']],
    ['Canada', ['CA']],
    ['Remote Canada', ['CA']],
    ['Toronto, ON, CA', ['CA']],
    ['Germany', ['DE']],
    ['Berlin', ['DE']],
    ['Berlin, DE', ['DE']],
    ['Wilmington, DE', ['US']],
    ['Australia', ['AU']],
    ['Sydney, NSW', ['AU']],
    ['Lagos, Nigeria', ['NG']],
    ['Abuja', ['NG']],
    ['Nairobi, Kenya', ['KE']],
    ['Bengaluru, Karnataka, India', ['IN']],
    ['Remote - Poland', ['PL']],
    ['São Paulo, Brazil', ['BR']],
    ['Côte d’Ivoire', ['CI']],
    ['Dublin, OH, US', ['US']],
    ['US or Canada', ['CA', 'US']],
    ['Remote (US/Canada)', ['CA', 'US']],
    ['New Jersey', ['US']],
    ['Tbilisi, Georgia', ['GE']],
    [' Southaven, MS; Memphis, TN', ['US']],
    ['Memphis, TN', ['US']],
    ['Plainfield, IN', ['US']],
    ['Bengaluru, KA, IN', ['IN']],
    ['Hyderabad, IN', ['IN']],
    ['Jakarta, ID', ['ID']],
    ['Belo Horizonte, MG', ['BR']],
    ['Paris, TX', ['US']],
    ['München, BY, DE', ['DE']],
    ['Madrid, MD, ES', ['ES']],
    ['Singapore, SG', ['SG']],
    ['Petaling Jaya, MY', ['MY']],
    ['SG - Singapore', ['SG']],
    ['Washington, D.C.', ['US']],
    ['San Mateo, CA United States', ['US']],
    ['New York, NY (HQ)', ['US']],
    ['San Francisco, CA • New York, NY • United States', ['US']],
    ['Santa Clara, CA or Remote', ['US']],
    ['Canada - Remote (ON, AB, BC, or NS Only)', ['CA']],
    ['Brighton and Hove, England, GB', ['GB']],
    ['US Only', ['US']],
    ['Ontario', ['CA']],
    ['Mexico City', ['MX']],
    ['Remote, Canada; Remote, United States', ['CA', 'US']],
    ['San Francisco, CA, New York, NY, Portland, OR, or Remote within Canada or United States', ['CA', 'US']],
    ['Home based - EMEA', null],
  ])('%s → %j', (location, countries) => {
    const r = read(location);
    expect(r.scope).toBe('listed');
    if (countries) expect(r.countries).toEqual(countries);
  });

  it.each(['Worldwide', 'Anywhere', 'World Wide - Remote', 'Home based - Worldwide', 'Remote (Global)', 'Work from anywhere'])(
    '%s is open worldwide', location => {
      expect(read(location)).toEqual({ scope: 'worldwide', countries: [], label: 'Worldwide' });
    });

  it.each(['Remote', 'Remote job', '', '   ', 'Distributed', 'Hybrid', 'On-site', 'Georgia', 'Washington', 'Unknown', 'CA', 'In-Office', 'Homeoffice', 'King Abdullah Economic City, 02', 'Global HQ, London', 'Remote - Anywhere (HQ in Berlin)'])(
    '%j says nothing about where people must live', location => {
      expect(read(location)).toEqual({ scope: 'unknown', countries: [], label: null });
    });

  // "Prefix - City, ST" is a US city and state, not a country code.
  it.each<[string, string[]]>([
    ['Hybrid - Boston, MA', ['US']],
    ['Remote - Denver, CO', ['US']],
    ['Remote - Indianapolis, IN', ['US']],
    ['Remote, Boise, ID', ['US']],
    ['Onsite - Chicago, IL', ['US']],
    ['Hybrid - San Francisco, CA', ['US']],
    ['Remote, US - Atlanta, GA', ['US']],
    ['Remote - Dublin, OH', ['US']],
    ['Bengaluru, KA, IN', ['IN']],
    ['Toronto, ON, CA', ['CA']],
    ['Sydney, New South Wales', ['AU']],
    ['Boston, New England', ['US']],
  ])('%s → %j', (location, countries) => {
    expect(read(location)).toMatchObject({ scope: 'listed', countries });
  });

  // An ad that leaves countries out must never read as open to them.
  it.each(['Remote, excluding India', 'Remote - Not available in Nigeria', 'Global remote (except US)', 'LATAM (excluding Brazil)', 'Remote outside the US', 'Anywhere but not the UK', 'Remote (non-US)'])(
    '%j is left to the AI check', location => {
      expect(read(location)).toEqual({ scope: 'unknown', countries: [], label: null });
    });

  it('reads null as not stated', () => {
    expect(read(null).scope).toBe('unknown');
  });

  it('expands regions to their countries', () => {
    const europe = read('Europe');
    expect(europe.label).toBe('Europe');
    expect(europe.countries).toEqual(expect.arrayContaining(['DE', 'FR', 'GB', 'PL', 'PT']));
    expect(europe.countries).not.toContain('NG');

    const emea = read('Remote - EMEA');
    expect(emea.label).toBe('EMEA');
    expect(emea.countries).toEqual(expect.arrayContaining(['NG', 'KE', 'DE', 'AE']));

    const africa = read('Remote, Africa');
    expect(africa.countries.sort()).toEqual([...AFRICA_CODES].sort());

    expect(read('North America').countries).toEqual(['CA', 'MX', 'US']);
    expect(read('LATAM').countries).toEqual(expect.arrayContaining(['BR', 'MX', 'AR']));
    expect(read('Remote - APAC').countries).toEqual(expect.arrayContaining(['IN', 'SG', 'AU']));
  });

  it('does not treat a place next to "anywhere" as worldwide', () => {
    const r = read('Anywhere in Europe');
    expect(r.scope).toBe('listed');
    expect(r.label).toBe('Europe');
  });

  it('prefers a named country over a city with the same name elsewhere', () => {
    expect(read('Birmingham, AL, US').countries).toEqual(['US']);
    expect(read('London, ON, CA').countries).toEqual(['CA']);
    expect(read('Perth, WA, AU').countries).toEqual(['AU']);
  });

  it('keeps words inside other words apart', () => {
    expect(read('Indianapolis, IN, US').countries).toEqual(['US']);
    expect(read('Milwaukee').scope).toBe('unknown');
    expect(read('Budapest').countries).toEqual(['HU']);
  });

  it('labels a short list of countries in words', () => {
    expect(read('US or Canada').label).toBe('United States and Canada');
    expect(read('Germany, France, Spain, Italy').label).toBe('Germany, France and 2 more');
  });
});

describe('placeInTitle', () => {
  const where = (title: string) => placeInTitle(title)?.countries ?? null;

  // Real titles of live jobs whose location says only "Anywhere" or "Worldwide".
  it.each<[string, string[]]>([
    ['Marketing Manager (remote US)', ['US']],
    ['Lead Product Manager-US Remote', ['US']],
    ['Tax Manager (US East Coast REMOTE)', ['US']],
    ['M&A Counsel (Remote in United States)', ['US']],
    ['IAM Engineer (Remote, US Eastern Time)', ['US']],
    ['Digital Marketing Manager - Remote USA', ['US']],
    ['Senior Accountant | Canada', ['CA']],
    ['Head of Sales, North America', ['CA', 'MX', 'US']],
    ['Software Engineer in Germany', ['DE']],
    ['Data Analyst (Remote - U.S.)', ['US']],
    ['Account Executive, UK & Ireland', ['GB', 'IE']],
  ])('%s', (title, countries) => {
    expect(where(title)).toEqual(countries);
  });

  it('reads regions and gives them their name', () => {
    expect(placeInTitle('Customer Success Manager, APAC')).toMatchObject({ scope: 'listed', label: 'APAC' });
    expect(placeInTitle('Regional Partner Manager, APAC')?.countries).toContain('SG');
    expect(placeInTitle('Senior Engineer, Platform (EMEA)')?.label).toBe('EMEA');
    expect(placeInTitle('Sales Lead - Asia-Pacific')?.label).toBe('APAC');
  });

  it('reads a city by the state or province after it, not by its name alone', () => {
    expect(where('Account Manager (Dublin, OH)')).toEqual(['US']);
    expect(where('Sales Representative (Athens, GA)')).toEqual(['US']);
    expect(where('Territory Manager - London, ON')).toEqual(['CA']);
    expect(where('Platform Engineer (Berlin, DE)')).toEqual(['DE']);
    expect(where('Account Manager (Dublin)')).toEqual(['IE']);
  });

  it('prefers the country a role is based in over the region it covers', () => {
    expect(placeInTitle('Senior Customer Engineer, Strategic Pursuits, APAC (Based in India)'))
      .toEqual({ scope: 'listed', countries: ['IN'], label: 'India' });
    expect(where('Business Development Representative - MENA (Saudi Arabia)')).toEqual(['SA']);
    expect(where('Enterprise Account Executive - DACH- Germany Based')).toEqual(['DE']);
    expect(placeInTitle('Senior Manager, Central Eastern Europe & Israel')?.countries).toContain('PL');
  });

  it('keeps a region listed next to a country in the same breath', () => {
    expect(placeInTitle('Partner Engineer, Middle East & Turkey')?.countries).toEqual(expect.arrayContaining(['AE', 'TR']));
    expect(placeInTitle('Director of Public Policy, UAE/Middle East')?.countries).toContain('SA');
    expect(placeInTitle('Technical Mentor (US Canada, Europe, MENA, India & APAC Timezones)')?.countries).toContain('SG');
  });

  it('reads a place only where the title sets it apart', () => {
    expect(where('US Remote Sales Executive')).toBeNull();
    expect(where('India Growth Lead')).toBeNull();
    expect(where('Full-Stack Engineer')).toBeNull();
  });

  it('needs the whole part to be about the place, not the job', () => {
    expect(where('Product Designer, Growth')).toBeNull();
    expect(where('Account Executive, Mid-Market')).toBeNull();
    expect(where('Engineer (Turkey Operations)')).toBeNull();
    expect(where('Senior Engineer - Remote')).toBeNull();
    expect(where('Senior Engineer (Global)')).toBeNull();
    expect(where('Specialist (US preferred)')).toBeNull();
  });

  it('does not read a language variant as a country', () => {
    expect(where('English (US) Subtitle Template Creators – Video Game Project')).toBeNull();
    expect(where('Freelance Korean to English (US) MTPE Video Game Specialist')).toBeNull();
    expect(where('Translator EN-US, Remote')).toBeNull();
    expect(where('Spanish-Mexico Voice Talent')).toBeNull();
    expect(where('English to Burmese (Myanmar) Linguist & Copy Editor')).toBeNull();
  });

  it('still reads where a bilingual role is based', () => {
    expect(where('Customer Service Representative - English/Spanish (Remote, US)')).toEqual(['US']);
    expect(where('Account Manager, German (Based in Germany)')).toEqual(['DE']);
  });

  it('keeps a title that says worldwide, whatever time zone it adds', () => {
    expect(where('Marketing Project Coordinator - (100% remote Worldwide - LATAM timezone)')).toBeNull();
    expect(where('Director of Sales - Remote (anywhere in the US)')).toEqual(['US']);
    expect(placeInTitle('Global Account Director, EMEA')?.label).toBe('EMEA');
  });

  it('does not read "us" in a sentence as the United States', () => {
    expect(where('Join Us - Remote')).toBeNull();
    expect(where('Grow with us | us')).toBeNull();
  });

  it('leaves titles that rule places out to the AI check', () => {
    expect(where('Senior Engineer (Non-US)')).toBeNull();
    expect(where('Support Agent - Remote, outside the US')).toBeNull();
    expect(where('Sales Manager (EMEA, excluding UK)')).toBeNull();
  });

  it('does not read two-letter job words as country codes', () => {
    expect(where('Engineer (ML, AI)')).toBeNull();
    expect(where('Support Specialist (IT)')).toBeNull();
  });

  it('reads nothing from an empty title', () => {
    expect(placeInTitle(null)).toBeNull();
    expect(placeInTitle('')).toBeNull();
  });
});

describe('hiringFromJob', () => {
  it('lets a place in the title correct a location that only says anywhere', () => {
    expect(hiringFromJob('Anywhere', 'Marketing Manager (remote US)'))
      .toEqual({ scope: 'listed', countries: ['US'], label: 'United States' });
    expect(hiringFromJob('Worldwide', 'Customer Success Manager, APAC')).toMatchObject({ scope: 'listed', label: 'APAC' });
  });

  it('fills in a location that says nothing', () => {
    expect(hiringFromJob('Remote', 'Senior Accountant (Remote - Canada)')).toEqual({ scope: 'listed', countries: ['CA'], label: 'Canada' });
    expect(hiringFromJob(null, 'Software Engineer in Germany')).toMatchObject({ countries: ['DE'] });
  });

  it('keeps the places the location names', () => {
    expect(hiringFromJob('Remote, US', 'Account Executive (Canada)')).toEqual({ scope: 'listed', countries: ['US'], label: 'United States' });
  });

  it('keeps worldwide when the title names no place', () => {
    expect(hiringFromJob('Worldwide', 'Senior Backend Engineer')).toEqual({ scope: 'worldwide', countries: [], label: 'Worldwide' });
    expect(hiringFromJob('Anywhere', 'English (US) Subtitle Template Creators – Video Game Project').scope).toBe('worldwide');
  });

  it('leaves a location that rules places out to the AI check', () => {
    expect(hiringFromJob('Remote, excluding Germany', 'Sales Lead (Europe)').scope).toBe('unknown');
  });
});

describe('hiringLabel', () => {
  it('describes each scope plainly', () => {
    expect(hiringLabel({ scope: 'worldwide', label: 'Worldwide' })).toBe('Hires worldwide');
    expect(hiringLabel({ scope: 'listed', label: 'United States' })).toBe('Hires in United States');
    expect(hiringLabel({ scope: 'unknown', label: null })).toBe('Hiring countries not stated');
    expect(hiringLabel(null)).toBe('Hiring countries not stated');
  });
});

describe('canApplyFrom', () => {
  it('answers yes, no or not stated', () => {
    expect(canApplyFrom({ scope: 'worldwide', countries: [] }, 'NG')).toBe('yes');
    expect(canApplyFrom({ scope: 'listed', countries: ['US'] }, 'NG')).toBe('no');
    expect(canApplyFrom({ scope: 'listed', countries: AFRICA_CODES as string[] }, 'NG')).toBe('yes');
    expect(canApplyFrom({ scope: 'unknown', countries: [] }, 'NG')).toBe('unknown');
    expect(canApplyFrom(null, 'NG')).toBe('unknown');
  });
});

describe('open-to countries', () => {
  it('maps every option to a real country code and name', () => {
    for (const c of OPEN_TO_COUNTRIES) {
      expect(countryName(c.code)).not.toBe(c.code);
      expect(openToCode(c.slug)).toBe(c.code);
    }
    expect(openToCode('nigeria')).toBe('NG');
    expect(openToCode('not-a-place')).toBeNull();
    expect(openToCode('')).toBeNull();
  });
});

describe('jobHiring', () => {
  it('prefers the stored answer, which may come from the AI check', () => {
    expect(jobHiring({ location: 'Remote', hiring_scope: 'worldwide', hiring_countries: [], hiring_label: 'Worldwide' }))
      .toEqual({ hiringScope: 'worldwide', hiringCountries: [], hiringLabel: 'Worldwide' });
  });

  it('reads the location when the job has not been checked yet', () => {
    expect(jobHiring({ location: 'Remote, US' })).toEqual({ hiringScope: 'listed', hiringCountries: ['US'], hiringLabel: 'United States' });
    expect(jobHiring({ location: 'Remote', hiring_scope: null })).toEqual({ hiringScope: 'unknown', hiringCountries: [], hiringLabel: null });
  });

  it('reads the title too, the same way the hiring check does', () => {
    expect(jobHiring({ location: 'Anywhere', title: 'Marketing Manager (remote US)' }))
      .toEqual({ hiringScope: 'listed', hiringCountries: ['US'], hiringLabel: 'United States' });
  });
});
