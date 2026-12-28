// Live password rules under a new-password field. Before the user types it
// shows the policy hint; after, a three-step meter and a checklist of the
// rules validatePassword() enforces (lib/auth/password.ts).
//
// The meter segments keep the `h-1 flex-1 rounded-full` classes that
// tests/e2e/auth.spec.ts looks for.
import { Check } from 'lucide-react';
import { passwordChecks } from '@/lib/auth/password';
import { cn } from '@/lib/utils';

export const PASSWORD_HINT = 'Use 8+ characters with an uppercase letter and a number.';

export function PasswordStrength({ password, id }: { password: string; id?: string }) {
  if (!password) {
    return <p id={id} className="mt-2 text-[13px] text-ink-4">{PASSWORD_HINT}</p>;
  }

  const checks = passwordChecks(password);
  const score = checks.filter(c => c.pass).length;
  const fill = score >= 3 ? 'bg-success' : score === 2 ? 'bg-warning' : 'bg-danger';

  return (
    <div id={id} className="mt-2.5">
      <div className="flex gap-1.5" aria-hidden="true">
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className={cn('h-1 flex-1 rounded-full transition-colors duration-200', i < score ? fill : 'bg-surface-3')}
          />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {checks.map(c => (
          <li
            key={c.label}
            className={cn('flex items-center gap-1.5 text-[13px] font-medium', c.pass ? 'text-success-ink' : 'text-ink-3')}
          >
            {c.pass ? (
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            ) : (
              <span aria-hidden="true" className="mx-[3px] h-2 w-2 rounded-full border-[1.5px] border-current" />
            )}
            {c.label}
            <span className="sr-only">{c.pass ? ': met' : ': not met yet'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
