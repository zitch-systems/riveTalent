import { describe, expect, it } from 'vitest';
import { analyseMatch, parseSkills } from './job-match';

const match = (jd: string, skills: string) => analyseMatch(jd, parseSkills(skills));

describe('Job Match', () => {
  it('scores a customer support job', () => {
    const result = match(
      'Customer Support Specialist (Remote). Answer tickets in Zendesk, handle live chat and email support, '
        + 'and troubleshoot account problems. Clear written communication matters.',
      'Customer service, Zendesk, Live chat, Email support, Communication',
    );
    expect(result.matched).toEqual(expect.arrayContaining(['Customer Support', 'Zendesk', 'Live Chat', 'Email Support', 'Communication']));
    expect(result.gaps).toEqual([]);
    expect(result.score).toBe(100);
  });

  it('gives a bookkeeper with every requested skill a high score and no gaps', () => {
    const result = match(
      'Remote Bookkeeper. You will own bookkeeping, bank reconciliations, accounts payable and payroll in '
        + 'QuickBooks and Xero. Proficient in Excel.',
      'Bookkeeping, Bank reconciliation, Accounts Payable, Payroll, QuickBooks, Xero, Microsoft Excel, Remote',
    );
    expect(result.gaps).toEqual([]);
    expect(result.partial).toEqual([]);
    expect(result.matched).toHaveLength(7);
    expect(result.score).toBe(100);
  });

  it('compares a social media manager with more than the word SEO', () => {
    const result = match(
      'Social Media Manager. Plan the content calendar, lead community management, write copy in Canva, '
        + 'run paid social campaigns and report in Google Analytics. Some SEO.',
      'SEO, Social media marketing, Content calendar, Canva',
    );
    expect(result.matched).toEqual(expect.arrayContaining(['SEO', 'Social Media', 'Content Calendar', 'Canva']));
    expect([...result.partial, ...result.gaps]).toEqual(expect.arrayContaining(['Community Management', 'Paid Social', 'Google Analytics']));
    expect(result.score).toBeGreaterThan(50);
    expect(result.score).toBeLessThan(100);
  });

  it('treats different spellings as one skill', () => {
    const result = match('We need React, Go, PostgreSQL and Node.js.', 'React.js, Golang, Postgres, NodeJS');
    expect(result).toMatchObject({ score: 100, total: 4, gaps: [], partial: [] });

    const short = match('Stack: JS, TS, k8s and golang.', 'JavaScript, TypeScript, Kubernetes, Go');
    expect(short).toMatchObject({ score: 100, total: 4 });
  });

  it('does not read everyday words as skills', () => {
    const jd = 'Go further with us and enjoy the rest of your week. Express yourself in your performance review. '
      + 'You will excel at what you do, and react quickly in a spring of growth. Our recruitment process has two steps.';
    expect(match(jd, '')).toMatchObject({ total: 0, gaps: [] });
    expect(match(jd, 'Go, REST, Express, Performance, Excel, React')).toMatchObject({ total: 0, matched: [] });
  });

  it('counts the same words when they are written as skills', () => {
    const result = match(
      'Build REST APIs with Node.js, Express and Go. Own web performance. Report in Excel.',
      'REST, Express, Go, Performance, Excel',
    );
    expect(result.matched).toEqual(expect.arrayContaining(['REST', 'Express', 'Go', 'Performance', 'Excel']));
    expect(result.gaps).toEqual([]);
    expect(result.partial).toEqual(['Node.js']);
  });

  it('does not mistake a longer word or phrase for a skill', () => {
    const result = match('A blank canvas, accounting for time zones, the notion that we can, and TS/SCI clearance.', 'Canva');
    expect(result).toMatchObject({ total: 0, matched: [], gaps: [] });
    expect(match('UI/UX design.', '').gaps).toEqual(['UI/UX']);
  });

  it('counts a skill listed twice, or with its level, once', () => {
    expect(parseSkills('Excel, excel, Remote, -, SQL.')).toEqual(['Excel', 'SQL']);
    const result = match('Skills: SQL, Phlebotomy, Excel.', 'SQL, Phlebotomy (certified), Excel (advanced)');
    expect(result).toMatchObject({ score: 100, total: 3 });
  });

  it('counts a skill of the member’s that the list does not have', () => {
    const result = match('Nurses: patient triage, telehealth and phlebotomy.', 'Patient triage, Telehealth, Phlebotomy');
    expect(result).toMatchObject({ score: 100, matched: ['Patient triage', 'Telehealth', 'Phlebotomy'] });
  });

  it('gives no percentage when the job names fewer than three skills', () => {
    const jd = 'We want a friendly person who knows Zendesk and Canva and enjoys the work.';
    expect(match(jd, 'Zendesk')).toMatchObject({ hasSkills: true, total: 2, score: null, matched: ['Zendesk'] });
    expect(match('Come and join our lovely team of people today.', 'Zendesk')).toMatchObject({ total: 0, score: null });
  });

  it('gives no score without CV skills, and never calls Remote a gap', () => {
    const result = match('Remote role using SQL, Figma and Jira, working remotely.', '');
    expect(result).toMatchObject({ hasSkills: false, score: null });
    expect(result.gaps.sort()).toEqual(['Figma', 'Jira', 'SQL']);
  });
});
