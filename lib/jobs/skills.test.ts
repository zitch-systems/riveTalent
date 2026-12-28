import { describe, expect, it } from 'vitest';
import { confirmedSkills, extractSkills } from './skills';

describe('extractSkills', () => {
  // Sentences like these are why an art director was once tagged "Go", "REST" and "Excel".
  it.each([
    'No issue will go unsolved, and you will be the go-to person.',
    'You own the go-to-market engine. Go Hilton Team Member Travel Program.',
    'Take time to rest and enjoy the rest of the week.',
    'You will excel in high-stakes environments. Excel at what you do.',
    'React quickly when things change. React to feedback.',
    'Create moments that spark joy. Backed by Sequoia Capital and Spark Capital.',
    'Join our Spring 2027 internship.',
    'A swift response, rust-proof, with guard rails and angular shapes.',
    'Balance airflow in the building.',
  ])('reads nothing into: %s', text => {
    expect(extractSkills(text)).toEqual([]);
  });

  it.each([
    ['Ruby, Rails, GoLang, and other technologies', ['Go', 'Rails']],
    ['We write Python, Go and Rust.', ['Python', 'Go', 'Rust']],
    ['Senior Go Engineer. Experience with Go.', ['Go']],
    ['Our main stack is React/NodeJs/Postgres.', ['React']],
    ['Mobile Platform (React Native)', ['React']],
    ['Integrations using REST and SOAP APIs', ['REST']],
    ['Proficiency in Microsoft Office, Outlook, Excel, and Word.', ['Excel']],
    ['advanced Excel skills', ['Excel']],
    ['Pipelines in Spark and Airflow', ['Spark', 'Airflow']],
    ['Java with Spring Boot', ['Java', 'Spring']],
    ['JAVASCRIPT, typescript', ['JavaScript', 'TypeScript']],
    ['MySQL, not plain NoSQL', ['MySQL']],
  ])('finds the skills in: %s', (text, skills) => {
    expect(extractSkills(text)).toEqual(expect.arrayContaining(skills));
    expect(extractSkills(text)).toHaveLength(skills.length);
  });

  it('gives at most eight', () => {
    expect(extractSkills('Python, JavaScript, TypeScript, Java, Kotlin, Node.js, SQL, AWS, GCP, Azure')).toHaveLength(8);
  });
});

describe('confirmedSkills', () => {
  it('drops a word the text only uses as a word', () => {
    expect(confirmedSkills({ title: 'Art Director', description: 'Ready to go, and excel?', skills: ['Go', 'Excel', 'Figma'] })).toEqual(['Figma']);
    expect(confirmedSkills({ title: 'Go Developer', description: 'Build services.', skills: ['Go'] })).toEqual(['Go']);
  });

  it('keeps everything when there is no description to check', () => {
    expect(confirmedSkills({ title: 'Art Director', description: null, skills: ['Go'] })).toEqual(['Go']);
    expect(confirmedSkills({ title: 'Art Director', skills: null })).toEqual([]);
  });
});
