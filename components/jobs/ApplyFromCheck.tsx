'use client';
// "Can I apply from Nigeria?" on the job page. Uses the country the visitor
// picked before (kept in this browser only), or lets them pick one here.
import { CheckCircle2, CircleHelp, XCircle } from 'lucide-react';
import { OPEN_TO_COUNTRIES, canApplyFrom } from '@/lib/jobs/open-to';
import { Select } from '@/components/ui/Field';
import { cn } from '@/lib/utils';
import { saveCountry, useSavedCountry } from './saved-country';

const GROUPS = Array.from(new Set(OPEN_TO_COUNTRIES.map(c => c.group)));

export function ApplyFromCheck({ scope, countries, label, movingHelp }: {
  scope: 'worldwide' | 'listed' | 'unknown';
  countries: string[];
  label: string | null;
  /** The ad offers relocation or visa help. */
  movingHelp: boolean;
}) {
  const country = useSavedCountry();
  const answer = country ? canApplyFrom({ scope, countries }, country.code) : null;

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label htmlFor="apply-from" className="text-[15px] font-semibold text-ink">Can I apply from</label>
        <Select
          id="apply-from"
          value={country?.slug ?? ''}
          onChange={e => saveCountry(e.target.value || null)}
          className="min-h-11 w-auto cursor-pointer rounded-full py-0 pl-4 pr-9 text-[16px] font-semibold md:min-h-10 md:text-sm"
        >
          <option value="">Choose your country</option>
          {GROUPS.map(group => (
            <optgroup key={group} label={group}>
              {OPEN_TO_COUNTRIES.filter(c => c.group === group).map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </optgroup>
          ))}
        </Select>
      </div>

      {country && answer && (
        <p aria-live="polite" className={cn(
          'mt-3 flex max-w-[62ch] items-start gap-2 text-base leading-relaxed',
          answer === 'yes' ? 'text-success-ink' : answer === 'no' ? 'text-ink-2' : 'text-warning-ink',
        )}>
          {answer === 'yes' && <CheckCircle2 className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />}
          {answer === 'no' && <XCircle className="mt-1 h-5 w-5 shrink-0 text-ink-4" aria-hidden="true" />}
          {answer === 'unknown' && <CircleHelp className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />}
          <span>
            {answer === 'yes' && (scope === 'worldwide'
              ? `Yes. The ad says people can work from anywhere, including ${country.name}.`
              : `Yes. The ad includes ${country.name}.`)}
            {answer === 'no' && `Not from ${country.name}. The ad says it hires in ${label ?? 'other countries'}.${movingHelp ? ' It does mention help with relocation or a visa.' : ''}`}
            {answer === 'unknown' && `The ad doesn’t say whether people in ${country.name} can apply. Ask the employer before you spend time on it.`}
          </span>
        </p>
      )}
    </div>
  );
}
