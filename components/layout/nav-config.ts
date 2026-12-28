// components/layout/nav-config.ts
//
// One source of truth for the marketing navigation: the desktop header
// menus, the mobile header sheet and the mobile bottom bar all read these
// lists, so a tool or guide is named and linked the same way everywhere.
import type { LucideIcon } from 'lucide-react';
import {
  Target, FileText, FileSignature, Video, Lightbulb,
  Wallet, BookOpen, Newspaper, Building2, Scale, CircleHelp,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  /** True only for features backed by an AI endpoint. */
  ai?: boolean;
}

// Career tools. Interview Prep is the one tool here that calls a model
// (/api/ai/interview-prep), so it alone carries the AI flag. Job Match, the
// CV score, the cover-letter drafts and the mock interview run locally, so
// their copy describes what they do without claiming AI. ("AI Interview" is
// the product's existing name and stays.)
export const CAREER_TOOLS: NavItem[] = [
  { href: '/match',          label: 'Job Match',      desc: 'Compare your skills with any job description', icon: Target },
  { href: '/cv',             label: 'CV Builder',     desc: 'An ATS-ready CV with a live score',            icon: FileText },
  { href: '/cover-letters',  label: 'Cover Letters',  desc: 'A tailored first draft in seconds',            icon: FileSignature },
  { href: '/interview',      label: 'AI Interview',   desc: 'Timed mock interviews with instant feedback',  icon: Video },
  { href: '/interview-prep', label: 'Interview Prep', desc: 'Role-specific questions and talking points',   icon: Lightbulb, ai: true },
];

/** Routes that count as "in the career tools" for active states. */
export const CAREER_TOOL_PREFIXES = CAREER_TOOLS.map(t => t.href);

export const RESOURCE_LINKS: NavItem[] = [
  { href: '/salary-guide', label: 'Salary guide',       desc: 'Pay ranges for remote roles',          icon: Wallet },
  { href: '/resources',    label: 'Career guides',      desc: 'Remote work, CVs and interviews',      icon: BookOpen },
  { href: '/blog',         label: 'Blog',               desc: 'Job-search advice for remote roles',   icon: Newspaper },
  { href: '/companies',    label: 'Companies',          desc: 'Employers with remote openings',       icon: Building2 },
  { href: '/compare',      label: 'Compare job boards', desc: 'How RiveTalent AI differs',            icon: Scale },
  { href: '/faq',          label: 'FAQ',                desc: 'Plans, payments and applications',     icon: CircleHelp },
];

export const RESOURCE_PREFIXES = RESOURCE_LINKS.map(l => l.href);

/** Smaller company links for the mobile sheet. */
export const COMPANY_LINKS = [
  { href: '/how-it-works',  label: 'How it works' },
  { href: '/for-employers', label: 'For employers' },
  { href: '/about',         label: 'About' },
  { href: '/contact',       label: 'Contact' },
];

/** True when `pathname` is `prefix` or nested under it. */
export function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + '/');
}

export function matchesAny(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some(p => matchesPrefix(pathname, p));
}

/** Screens without the phone tab bar: portals with their own nav, auth forms, the app's payment hand-back. */
export const TABBAR_HIDDEN_PREFIXES = ['/admin', '/agent', '/security', '/login', '/register', '/forgot-password', '/reset-password', '/auth', '/mobile'];

export function isTabBarHidden(pathname: string): boolean {
  return matchesAny(pathname, TABBAR_HIDDEN_PREFIXES);
}

/** Hand-off pages the mobile app opens in a browser (the Paystack return): no
 *  marketing header or footer either, only the page's own card, so nothing
 *  pulls the person away from going back to the app. */
export const HANDOFF_PREFIXES = ['/mobile'];

export function isHandoffRoute(pathname: string): boolean {
  return matchesAny(pathname, HANDOFF_PREFIXES);
}
