// lib/scam-detect.ts
// First-pass scam screen for jobs being ingested.
//
// Goal: catch the most obvious scam patterns BEFORE they reach the public
// /jobs feed. Heuristic, not perfect — we mark suspicious rows `flagged`
// in the DB so an admin can sweep them at /admin/jobs. False positives
// are recoverable (admin clears the flag); false negatives are the real
// risk we're guarding against ("I paid for Pro and the jobs are scams"
// → reputational death for a Paystack-billing platform).
//
// Patterns covered (priority-ordered):
//   1. Applying or being paid through Telegram, WhatsApp, Signal, Cash App,
//      Venmo, Zelle or a crypto wallet: hallmarks of advance-fee fraud. The
//      name alone is no signal: Block makes Cash App, and support teams answer
//      customers on WhatsApp. It takes an instruction to the applicant.
//   2. MLM phrases (downline, earn passive income, be your own boss).
//   3. apply_email on a free webmail domain (gmail/yahoo/outlook/proton)
//      — legit small employers do use these, so this alone only
//      contributes; we need at least one other signal to flag.
//   4. Impossible pay, or high hourly pay with "no experience required".
//   5. A yearly salary above $1.5M.
//
// A flagged job is hidden from everyone, so a rule that catches ordinary jobs
// does real harm: one that flagged any salary over $2,000 hid 24,000 of them.
//
// Returns null when clean, or {flagged_reason} when suspicious. The
// reason string is `<class>:<detail>` so /admin/jobs can group it.

import { normalizeJobDescription } from '@/lib/job-description';

export interface ScamCheckInput {
  title?: string | null;
  description?: string | null;
  apply_url?: string | null;
  apply_email?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  currency?: string | null;
  company?: string | null;
}

const FREE_WEBMAIL = /@(gmail|googlemail|yahoo|hotmail|outlook|live|aol|protonmail|proton\.me|icloud|mail\.ru|yandex)\.[a-z.]{2,8}$/i;

// Hosts a scam uses to route applicants off-platform. If apply_url points at
// one of these it's a near-certain fraud channel — checked directly against the
// URL host (the free-text regex pass only catches them when mentioned in prose).
const OFF_PLATFORM_APPLY_HOSTS = [
  't.me', 'telegram.me', 'telegram.org', 'wa.me', 'whatsapp.com',
  'chat.whatsapp.com', 'signal.me', 'discord.gg',
];

// A way to reach the poster: flagged wherever it stands.
const CONTACT_DETAILS = [
  /\bt\.me\/[a-z0-9_]+/i,
  /\bwa\.me\/\+?\d/i,
  /\bwhatsapp\.com\/\+?\d/i,
  // "Telegram @handle", "WhatsApp: +1 555…", "Signal number 555…"
  /\b(?:telegram|whats\s?app|signal)\s*(?:number|no\.?|id|handle|username)?\s*[:#-]?\s*(?:@\w|\+?\(?\d[\d\s()-]{6,})/i,
];

// "signal" is an ordinary word too, so only "on Signal." or "via Signal for …".
const CHAT_APP = String.raw`(?:telegram\b|whats\s?app\b|signal(?=\s*(?:$|[^\w\s-]|(?:app|messenger|for|at|if|to\s+(?!noise))\b)))`;
const VIA_CHAT = String.raw`\b(?:via|on|through|over|by|using|to)\s+(?:(?:our|my|the|official)\s+){0,2}${CHAT_APP}`;
const PAY_APP = String.raw`(?:cash\s?app|zelle|venmo)`;
// The words between, unless they turn to the work itself: "your CV to join the
// team that builds on WhatsApp", "interview customers over WhatsApp".
const GAP = String.raw`(?:(?!\b(?:that|which|who|users?|customers?|clients?|candidates?|participants?|to\s+(?:join|build|work|help|lead|be|become|grow|create|support))\b)[^.\n]){0,40}`;

// Instructions to the applicant in plain words.
const INSTRUCTIONS = [
  // "message us on Telegram", "contact HR via Signal"
  String.raw`\b(?:contact|message|text|dm|add|reach|write|chat|talk|ping)\s+(?:out\s+)?(?:to\s+|with\s+)?(?:us|me|hr|(?:our|the)\s+(?:hr|recruiter|hiring\s+manager|manager))\b${GAP}${VIA_CHAT}`,
  // "apply via WhatsApp", "send your CV on Telegram", "interviews are held on WhatsApp"
  String.raw`\bapply(?:\s+(?:now|today|here|directly|online|only|for\s+(?:this|the)\s+\w+))*\s+${VIA_CHAT}`,
  String.raw`\b(?:cv|resume|résumé|your\s+(?:application|details))\b${GAP}${VIA_CHAT}`,
  String.raw`(?<!\b(?:customer|client|user|research)\s)\binterviews?\b${GAP}${VIA_CHAT}`,
  // "we will Cash App you $500", "you are paid daily through Zelle"
  String.raw`(?:\b(?:will|we|i|can|just|please|then)|['’]ll)\s+${PAY_APP}\s+(?:you|me)\b`,
  String.raw`\b(?:paid|pay\s+you|send\s+you|deposit(?:ed)?|fee|refund(?:ed)?|reimbursed?)\b[^.\n]{0,40}\b(?:via|through|by|on|using|with|to)\s+(?:your\s+)?${PAY_APP}\b`,
  String.raw`\byour\s+(?:btc|bitcoin|eth|ethereum|usdt|crypto(?:currency)?)\s*(?:wallet|address)\b`,
  String.raw`\b(?:send|transfer|deposit)\b[^.\n]{0,40}\b(?:btc|bitcoin|usdt|crypto)\b[^.\n]{0,20}\b(?:wallet|address)\b`,
].map(rule => new RegExp(rule, 'gi'));

// Employers warn about fraud with the same words: "we never interview on
// WhatsApp". "Don't hesitate to message us on WhatsApp" is no warning.
const NOT = /\b(?:never|not|cannot|nor)\b|n['’]t\b/i;
const NOT_REALLY = /\b(?:do\s+not|don['’]t|never)\s+(?:hesitate|wait|miss|delay)\b|\bnot\s+only\b|\bwhy\s+not\b|\b(?:no|not\s+an?)\s+(?:scam|fraud|fake)\w*/gi;
const WARNING = /\b(?:never[^.\n]{0,40}:|scam|fraud|fake|impersonat|beware|phishing|pretend)/i;

function isWarning(text: string, start: number, end: number): boolean {
  const before = text.slice(Math.max(0, start - 200), start).replace(NOT_REALLY, ' ');
  const match = text.slice(start, end);
  const after = text.slice(end, end + 120).split(/[.!?\n]/)[0];
  const sentence = before.split(/[.!?\n]/).pop() + match;
  return WARNING.test(before + match + after) || NOT.test(sentence);
}

const MLM_MARKERS = [
  /\bdownline\b/i,
  /\bbe\s+your\s+own\s+boss\b/i,
  /\bmulti-?level\s+marketing\b/i,
  /\b(?:earn|generate|make|build|create)\b[^.\n]{0,20}\b(?:passive|residual)\s+income\b/i,
];

const TOO_GOOD_PAY = [
  /\bearn\s*\$?(?:[3-9]\d{3}|\d{5,})\s*(?:per|\/|a)\s*(?:day|week)\b/i,
  /\$\s?(?:[5-9]\d{2}|\d{4,})\s*(?:\/|per|an)\s*(?:hour|hr)\b/i, // "$500/hour"; a lawyer may ask $350
];
// Fair for a consultant, not for a job that asks for nothing.
const HIGH_PAY = /\$\s?\d{3,}\s*(?:\/|per|an?)\s*(?:hour|hr|day)\b/i;
const NO_EXPERIENCE = /\bno\s+experience\s+(?:is\s+)?(?:required|needed|necessary)\b/i;

const SALARY_CEILING_YEAR = 1_500_000;
// 1.5 million a year is an ordinary salary in naira, rupees or yen.
const CEILING_CURRENCIES = new Set(['', 'USD', 'EUR', 'GBP']);

export function detectScam(job: ScamCheckInput): { flagged: true; flagged_reason: string } | null {
  const reasons: string[] = [];
  // Scan the structured apply channel too — the apply_url / apply_email ARE the
  // off-platform routing a scam uses, and were previously never inspected (so a
  // clean description with `apply_url: t.me/...` sailed through).
  const raw = `${job.title ?? ''}\n${job.description ?? ''}\n${job.apply_url ?? ''}\n${job.apply_email ?? ''}`;
  // As a reader sees it. The raw text is searched too, for the links in its HTML.
  const text = normalizeJobDescription(raw);

  // 0. apply_url pointing at an off-platform messaging host — near-certain
  //    fraud. Check the parsed host directly (the regex pass can miss URL forms).
  if (job.apply_url) {
    try {
      const host = new URL(job.apply_url).hostname.replace(/^www\./, '').toLowerCase();
      if (OFF_PLATFORM_APPLY_HOSTS.some((h) => host === h || host.endsWith('.' + h))) {
        return { flagged: true, flagged_reason: `apply_off_platform_host:${host.slice(0, 30)}` };
      }
    } catch { /* unparseable apply_url — the free-text regex pass below still scans it */ }
  }

  // 1. Off-platform apply instructions — strong signal. Single hit flags.
  const hit = CONTACT_DETAILS.map(re => re.exec(raw) ?? re.exec(text)).find(Boolean)
    ?? INSTRUCTIONS.flatMap(re => [...text.matchAll(re)]).find(m => !isWarning(text, m.index, m.index + m[0].length));
  if (hit) {
    return { flagged: true, flagged_reason: `apply_off_platform:${hit[0].toLowerCase().replace(/\W+/g, '_').slice(0, 30)}` };
  }

  // 2. MLM markers — strong signal. Single hit flags.
  for (const re of MLM_MARKERS) {
    const m = re.exec(text);
    if (m) {
      return { flagged: true, flagged_reason: `mlm_marker:${m[0].toLowerCase().replace(/\W+/g, '_').slice(0, 30)}` };
    }
  }

  // 3. Too-good pay claims — strong signal.
  if (TOO_GOOD_PAY.some(re => re.test(text)) || (HIGH_PAY.test(text) && NO_EXPERIENCE.test(text))) {
    return { flagged: true, flagged_reason: 'too_good_pay' };
  }

  // 4. Salary sanity bound.
  const salary = Math.max(job.salary_min ?? 0, job.salary_max ?? 0);
  if (salary > SALARY_CEILING_YEAR && CEILING_CURRENCIES.has((job.currency ?? '').toUpperCase())) {
    reasons.push('salary_max_implausible');
  }

  // 5. Free-webmail apply_email is a soft signal — only flag when paired
  // with something else (eg. an extra reason from above, OR no apply_url
  // at all, which suggests an email-only contact from a non-corporate
  // address).
  const webmail = job.apply_email && FREE_WEBMAIL.test(job.apply_email);
  if (webmail) {
    if (!job.apply_url || reasons.length > 0) {
      reasons.push('webmail_apply_email');
    }
  }

  if (reasons.length === 0) return null;
  return { flagged: true, flagged_reason: reasons.join(',') };
}
