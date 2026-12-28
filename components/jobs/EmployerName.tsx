'use client';
// components/jobs/EmployerName.tsx
//
// The employer's name is a subscriber feature: Pro members and admins see it,
// everyone else sees that Pro includes it. The server decides, and sends
// HIDDEN_COMPANY_LABEL instead of a name it withholds (lib/jobs/company-mask.ts),
// so nothing here has to hide a name that already reached the browser.
import { Lock } from 'lucide-react';
import { HIDDEN_COMPANY_LABEL, UNNAMED_COMPANY } from '@/lib/jobs/company-mask';
import { useAuthStore } from '@/lib/store';

export function EmployerName({ company = HIDDEN_COMPANY_LABEL }: { company?: string }) {
  const plan = useAuthStore(s => s.user?.plan);
  if (company === UNNAMED_COMPANY) return <>Employer not named</>;
  if (company !== HIDDEN_COMPANY_LABEL) return <>{company}</>;
  // Pages that are the same for everyone never carry the name, so Pro members
  // read it on the job itself.
  if (plan === 'pro' || plan === 'admin') return <>Employer named on the job page</>;
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 align-bottom">
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="truncate">Employer name with Pro</span>
    </span>
  );
}
