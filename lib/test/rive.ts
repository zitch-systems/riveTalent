// Test data only. Nobody real, and never shown on the site.
import type { RiveProfile } from '@/lib/rive/types';

export const sampleProfile = (more: Partial<RiveProfile> = {}): RiveProfile => ({
  name: 'Test Member', headline: 'Customer support agent', email: 'member@example.test', phone: '+234 800 000 0000',
  location: 'Lagos, Nigeria', country: 'Nigeria', linkedin: '', portfolio: '',
  summary: 'Support agent with 3 years in live chat and email.',
  experience: [
    { title: 'Support Agent', company: 'Example Telecom', location: 'Lagos', start: 'Jan 2022', end: 'Present', bullets: ['Answer 40 tickets a day in Zendesk', 'Train new agents'] },
    { title: 'Front Desk Officer', company: 'Example Hotel', location: 'Ibadan', start: '2020', end: '2021', bullets: ['Customer service at the front desk', 'Handled live chat'] },
  ],
  education: [{ qualification: 'BSc Economics', school: 'Example University', start: '2015', end: '2019' }],
  projects: [], certificates: [], skills: ['Zendesk', 'Live chat', 'Excel'], languages: ['English', 'Yoruba'],
  years: 3, level: 'mid', field: 'other',
  roles: ['Customer Support Specialist'], searches: ['customer support', 'support specialist'],
  strengths: ['Real ticket volume'], fixes: ['Say how fast you reply'],
  ...more,
});
