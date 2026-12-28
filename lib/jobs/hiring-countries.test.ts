import { describe, expect, it } from 'vitest';
import { canApplyFrom, hiringFromLocation, hiringLabel, openToCode, OPEN_TO_COUNTRIES, jobHiring } from './hiring-countries';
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
});
