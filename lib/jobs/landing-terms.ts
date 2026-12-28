// lib/jobs/landing-terms.ts — which jobs belong on each skill, industry and
// city landing page.
//
// Two indexes answer these questions cheaply: whole words in the job title, and
// words anywhere in the job (jobs.search_vector: title, tags, description).
// Keep `text` to plain words. A title-only word (`react:A`) or a phrase of
// common words (`machine <-> learning`) makes Postgres open the full text of
// every job that has the words, tens of thousands of disk reads for one page.
import { wordPattern, type Term } from './region-terms';

export interface Topic {
  /** Title words that put a job on the page. These jobs are listed first. */
  title: Term[];
  /** A tsquery that puts a job on the page wherever the words are. */
  text?: string;
  /** Title words that list a `text` match before the others. */
  related?: Term[];
  /** What the page's link searches /jobs for, when its own name would find the wrong jobs. */
  search?: string;
}

export const SKILL_TERMS: Record<string, Topic> = {
  // "react" is also a verb, so in running text it needs company.
  react:              { title: ['react', 'reactjs', 'react.js'], text: "reactjs | 'react.js' | (react & (javascript | typescript | redux | jsx | css))", related: ['frontend', 'front-end', 'front end', 'full stack', 'full-stack', 'fullstack'] },
  typescript:         { title: ['typescript'], text: 'typescript', related: ['frontend', 'full stack', 'full-stack', 'fullstack', 'software engineer'] },
  node:               { title: ['node', 'nodejs', 'node.js'], text: "nodejs | 'node.js'", related: ['backend', 'back-end', 'full stack', 'full-stack', 'fullstack'] },
  python:             { title: ['python'], text: 'python', related: ['backend', 'data engineer', 'machine learning', 'software engineer', 'data scientist'] },
  django:             { title: ['django'], text: 'django', related: ['python', 'backend'] },
  rails:              { title: ['rails', 'ruby'], text: 'rails & (ruby | backend | engineer | developer)', related: ['backend', 'full stack', 'full-stack', 'fullstack'] },
  // "Go" alone would list go-to-market roles.
  go:                 { title: ['golang'], text: 'golang', related: ['go', 'backend', 'software engineer'], search: 'golang' },
  rust:               { title: ['rust'], text: 'rust & (engineer | developer | software)', related: ['systems', 'backend', 'software engineer'] },
  java:               { title: ['java'], text: 'java', related: ['backend', 'software engineer', 'full stack'] },
  kotlin:             { title: ['kotlin', 'android'], text: 'kotlin', related: ['mobile', 'backend'] },
  // SWIFT is also a bank payment network.
  swift:              { title: ['ios', 'swiftui', 'swift developer', 'swift engineer'], text: 'swiftui | (swift & (ios | xcode | macos))', related: ['mobile', 'apple'] },
  flutter:            { title: ['flutter'], text: 'flutter', related: ['mobile'] },
  'react-native':     { title: ['react native', 'react-native'], text: 'react <-> native', related: ['mobile', 'ios', 'android'] },
  devops:             { title: ['devops', 'sre', 'site reliability'], text: 'devops | sre', related: ['platform', 'infrastructure', 'cloud'] },
  aws:                { title: ['aws'], text: 'aws', related: ['cloud', 'devops', 'infrastructure', 'platform', 'solutions architect'] },
  kubernetes:         { title: ['kubernetes', 'k8s'], text: 'kubernetes | k8s', related: ['devops', 'platform', 'infrastructure', 'sre', 'site reliability'] },
  terraform:          { title: ['terraform'], text: 'terraform', related: ['devops', 'infrastructure', 'platform', 'cloud', 'sre'] },
  sql:                { title: ['sql'], text: 'sql', related: ['database', 'data analyst', 'data engineer', 'analytics', 'business intelligence'] },
  postgres:           { title: ['postgres', 'postgresql'], text: 'postgres | postgresql', related: ['database', 'backend', 'data engineer'] },
  figma:              { title: ['figma'], text: 'figma', related: ['designer', 'design', 'ux', 'ui'] },
  seo:                { title: ['seo'], text: 'seo', related: ['content', 'marketing', 'growth'] },
  content:            { title: ['content', 'copywriter', 'editor'], search: 'content writer' },
  copywriting:        { title: ['copywriter', 'copywriting'], text: 'copywriting', related: ['content', 'writer', 'marketing'] },
  'sales-dev':        { title: ['sdr', 'bdr', 'sales development', 'business development representative'], search: 'sales development' },
  vue:                { title: ['vue', 'vuejs', 'vue.js'], text: "vue | vuejs | 'vue.js'", related: ['frontend', 'front-end', 'full stack', 'full-stack', 'fullstack'] },
  angular:            { title: ['angular', 'angularjs'], text: 'angular | angularjs', related: ['frontend', 'front-end', 'full stack', 'full-stack', 'fullstack'] },
  svelte:             { title: ['svelte', 'sveltekit'], text: 'svelte | sveltekit', related: ['frontend', 'full stack', 'full-stack', 'fullstack'] },
  nextjs:             { title: ['next.js', 'nextjs'], text: "nextjs | 'next.js'", related: ['frontend', 'full stack', 'full-stack', 'fullstack'] },
  nestjs:             { title: ['nestjs', 'nest.js'], text: "nestjs | 'nest.js'", related: ['backend', 'full stack', 'full-stack', 'fullstack'] },
  fastapi:            { title: ['fastapi'], text: 'fastapi', related: ['python', 'backend'] },
  scala:              { title: ['scala'], text: 'scala', related: ['data engineer', 'backend'] },
  elixir:             { title: ['elixir'], text: 'elixir', related: ['backend', 'full stack', 'full-stack', 'fullstack'] },
  // The search index drops "#" and the leading dot, leaving "c" and "net".
  csharp:             { title: ['c#', 'net', 'dotnet', 'asp.net'], text: "dotnet | csharp | 'asp.net' | (c & net & (developer | engineer) & (software | backend | azure | microsoft))", related: ['software engineer', 'backend', 'full stack'], search: '.NET developer' },
  ruby:               { title: ['ruby', 'rails'], text: 'ruby', related: ['backend', 'full stack', 'full-stack', 'fullstack'] },
  php:                { title: ['php', 'laravel', 'wordpress'], text: 'php | laravel', related: ['backend', 'full stack', 'full-stack', 'fullstack', 'web developer'] },
  graphql:            { title: ['graphql'], text: 'graphql', related: ['frontend', 'backend', 'full stack', 'full-stack', 'fullstack'] },
  mongodb:            { title: ['mongodb'], text: 'mongodb', related: ['backend', 'database', 'full stack', 'full-stack', 'fullstack'] },
  redis:              { title: ['redis'], text: 'redis', related: ['backend', 'infrastructure'] },
  docker:             { title: ['docker'], text: 'docker', related: ['devops', 'platform', 'infrastructure', 'backend'] },
  gcp:                { title: ['gcp', 'google cloud'], text: 'gcp | gke', related: ['cloud', 'devops', 'infrastructure', 'platform'] },
  azure:              { title: ['azure'], text: 'azure', related: ['cloud', 'devops', 'infrastructure', 'platform'] },
  'data-engineering': { title: [/data engineer(ing|s)?/] },
  'machine-learning': { title: ['machine learning', 'ml', 'deep learning', 'mlops', 'data scientist', 'applied scientist'] },
  cybersecurity:      { title: [/cyber\w*/, 'infosec', 'appsec', /security (engineer|analyst|architect|operations|researcher)/, /(information|application|cloud|product|network) security/] },
};

export const INDUSTRY_TERMS: Record<string, Topic> = {
  finance:    { title: [/financ\w*/, /account(ant|ing)/, /treasur\w*/, 'payroll', /bookkeep\w*/, 'controller', /audit\w*/, 'tax'] },
  fintech:    { title: ['fintech', 'payments', 'banking', 'lending'], text: 'fintech | neobank | insurtech | wealthtech' },
  crypto:     { title: ['crypto', 'blockchain', 'web3', 'defi'], text: 'crypto | cryptocurrency | blockchain | web3 | defi | nft', search: 'crypto' },
  // Nearly every company now mentions AI, so only the title counts.
  ai:         { title: ['ai', 'ml', 'llm', 'machine learning', 'data scientist'], search: 'machine learning' },
  saas:       { title: ['saas'], text: 'saas' },
  ecommerce:  { title: ['ecommerce', 'e-commerce', 'shopify', 'marketplace'], text: "ecommerce | shopify | 'e-commerce'" },
  healthtech: { title: [/health\w*/, 'clinical', 'medical', /nurs\w+/, /pharmac\w+/, /therapist\w*/, 'physician', 'patient'], search: 'healthcare' },
  edtech:     { title: ['teacher', 'tutor', 'curriculum', /instruct\w+/, /education\w*/, 'edtech', 'faculty', 'elearning', 'e-learning'], search: 'education' },
  climate:    { title: ['climate', 'carbon', 'solar', /sustainab\w+/, 'renewable', 'renewables', 'energy', 'cleantech'], search: 'climate' },
  gaming:     { title: [/games?/, 'gaming', 'gameplay', 'esports', 'unity', 'unreal'] },
  agency:     { title: ['agency', /consult\w+/], search: 'consulting' },
};

/** City page slug → the country value /jobs filters by. */
export const CITY_COUNTRY: Record<string, string> = {
  lagos: 'nigeria', abuja: 'nigeria', 'port-harcourt': 'nigeria',
  nairobi: 'kenya', mombasa: 'kenya',
  'cape-town': 'south-africa', johannesburg: 'south-africa', durban: 'south-africa',
  accra: 'ghana', cairo: 'egypt', casablanca: 'morocco', kampala: 'uganda',
  kigali: 'rwanda', 'addis-ababa': 'ethiopia', 'dar-es-salaam': 'tanzania',
};

/** The /jobs search for a skill or industry page. */
export function topicSearch(topic: Topic, label: string): string {
  return `/jobs?q=${encodeURIComponent(topic.search ?? label)}`;
}

/** Whether a job title has one of the words. */
export function hasWord(title: string, terms: readonly Term[]): boolean {
  return new RegExp(wordPattern(terms), 'i').test(title);
}
