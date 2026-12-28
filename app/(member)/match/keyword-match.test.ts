import { describe, expect, it } from 'vitest';
import { mentionsKeyword } from './keyword-match';

const jd = (s: string) => s.toLowerCase();

describe('Job Match keyword detection', () => {
  it('does not read JavaScript as Java', () => {
    const text = jd('Frontend Engineer (Remote). We use JavaScript and TypeScript with React.');
    expect(mentionsKeyword(text, 'java')).toBe(false);
    expect(mentionsKeyword(text, 'javascript')).toBe(true);
    expect(mentionsKeyword(text, 'typescript')).toBe(true);
    expect(mentionsKeyword(jd('Backend: Java 17, Spring and Kotlin.'), 'java')).toBe(true);
  });

  it('matches whole words only', () => {
    expect(mentionsKeyword(jd('A genuine interest in fintech.'), 'rest')).toBe(false);
    expect(mentionsKeyword(jd('Customers expressed strong demand.'), 'express')).toBe(false);
    expect(mentionsKeyword(jd('A reactive mindset.'), 'react')).toBe(false);
    expect(mentionsKeyword(jd('Experience with NoSQL stores.'), 'sql')).toBe(false);
    expect(mentionsKeyword(jd('Hosted on GitHub.'), 'git')).toBe(false);
  });

  it('keeps tokens that contain dots, slashes or hyphens whole', () => {
    expect(mentionsKeyword(jd('Node.js and Next.js services.'), 'node.js')).toBe(true);
    expect(mentionsKeyword(jd('Node.js and Next.js services.'), 'next.js')).toBe(true);
    expect(mentionsKeyword(jd('Own our CI/CD pipelines.'), 'ci/cd')).toBe(true);
    expect(mentionsKeyword(jd('We use styled-components.'), 'styled-components')).toBe(true);
  });

  it('finds keywords next to punctuation', () => {
    expect(mentionsKeyword(jd('Postgres, SQL, and Redis.'), 'sql')).toBe(true);
    expect(mentionsKeyword(jd('Strong HTML/CSS skills.'), 'css')).toBe(true);
    expect(mentionsKeyword(jd('Python, Go and Rust.'), 'go')).toBe(true);
    expect(mentionsKeyword(jd('Built with React.'), 'react')).toBe(true);
    expect(mentionsKeyword(jd('A remote-first team.'), 'remote')).toBe(true);
  });

  it('accepts common endings of the same skill', () => {
    expect(mentionsKeyword(jd('ReactJS and AngularJS.'), 'react')).toBe(true);
    expect(mentionsKeyword(jd('ReactJS and AngularJS.'), 'angular')).toBe(true);
    expect(mentionsKeyword(jd('Design RESTful APIs.'), 'rest')).toBe(true);
    expect(mentionsKeyword(jd('You will work remotely.'), 'remote')).toBe(true);
  });

  it('accepts a version number after the skill', () => {
    expect(mentionsKeyword(jd('Automation in Python3 scripts.'), 'python')).toBe(true);
    expect(mentionsKeyword(jd('Vue3 and CSS3 on the front end.'), 'vue')).toBe(true);
    expect(mentionsKeyword(jd('Vue3 and CSS3 on the front end.'), 'css')).toBe(true);
    expect(mentionsKeyword(jd('Semantic HTML5 markup.'), 'html')).toBe(true);
    expect(mentionsKeyword(jd('Java8 or newer.'), 'java')).toBe(true);
    expect(mentionsKeyword(jd('We use JavaScript.'), 'java')).toBe(false);
  });

  it('keeps the "ly" ending for remote only', () => {
    expect(mentionsKeyword(jd('Copying is expressly prohibited.'), 'express')).toBe(false);
    expect(mentionsKeyword(jd('An Express.js API.'), 'express')).toBe(true);
  });

  it('does not read "go-to" as the Go language', () => {
    expect(mentionsKeyword(jd('Be the go-to person for billing.'), 'go')).toBe(false);
  });
});
