import type { CvDraft } from '@/lib/member/drafts';

/** A clearly fictional member, for the tests. */
export const SAMPLE: CvDraft = {
  name: 'Ọláyẹmí Ṣadé Testperson',
  headline: 'Customer Success Manager',
  email: 'olayemi@example.test',
  phone: '+234 800 000 0000',
  location: 'Lagos, Nigeria',
  linkedin: 'linkedin.com/in/example-test',
  portfolio: 'https://portfolio.example.test',
  summary: 'Customer success manager with five years supporting software customers across Africa and Europe. Calm under pressure, clear in writing and used to working across time zones.',
  experience: [
    {
      title: 'Customer Success Manager', company: 'Fictional Software Ltd', start: 'Jan 2022', end: 'Present',
      desc: '• Looked after 40 business customers worth ₦12,000,000 a year\n- Ran onboarding calls and wrote help articles for new customers, then turned their feedback into clear requests for the product team\n* Raised renewal rates',
    },
    { title: 'Support Specialist', company: 'Invented Payments Co', start: 'Mar 2019', end: 'Dec 2021', desc: 'Answered customer questions by email and chat.' },
  ],
  education: [{ qualification: 'BSc Economics', school: 'University of Nowhere', start: '2014', end: '2018' }],
  projects: [{ name: 'Help centre rebuild', detail: 'Rewrote 60 articles <draft & final> in plain English.' }],
  certificates: 'Certificate in Customer Care, Imaginary Institute, 2020\nPractice Data Course, 2021',
  skills: 'Customer onboarding, Zendesk, HubSpot, Written communication, Training, Google Workspace',
  languages: 'English, Yorùbá, French',
};

export const SECTIONS = ['Summary', 'Experience', 'Education', 'Projects', 'Certificates', 'Skills', 'Languages'];
