// lib/source-trust.ts — where a listing came from, in words a job seeker can
// use. Employers are not checked one by one, so no label may say "verified".
import { parseATSApiUrl } from '@/lib/ats-detect';

export type SourceTrust = 'company' | 'feed' | 'team';

/** Rows from company boards and from custom feeds both say "api"; only the
 *  address tells them apart. It can hold the employer's name: keep it on the
 *  server. */
export function getSourceTrust(source: string | null | undefined, sourceUrl: string | null | undefined): SourceTrust {
  if (!source || source === 'manual' || source === 'ai-discovery') return 'team';
  return source === 'api' && parseATSApiUrl(sourceUrl) ? 'company' : 'feed';
}

export const SOURCE_TRUST: Record<SourceTrust, { label: string; text: string }> = {
  company: {
    label: 'Company hiring board',
    text:  'Read from the company’s own public hiring board. We don’t check every role, so confirm it is open where you live before you apply.',
  },
  feed: {
    label: 'Job feed',
    text:  'Collected from another job site. Check the employer’s own listing, and where they hire, before you apply.',
  },
  team: {
    label: 'Added by our team',
    text:  'Added or approved by RiveTalent AI. Confirm where the company hires before you apply.',
  },
};
