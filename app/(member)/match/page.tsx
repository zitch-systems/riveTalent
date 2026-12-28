'use client';
// app/(member)/match/page.tsx — Job Match: the open jobs that fit the member's
// CV (Rive AI), and a quick keyword comparison with one ad that needs no AI.
import { useState } from 'react';
import { FileSearch } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { useMemberGate } from '@/lib/member/use-member-gate';
import { MemberLoading } from '@/components/member/MemberLoading';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/primitives';
import { CvMatches } from '@/components/rive/CvMatches';
import { ToolPage } from '../cv/_components/tool-ui';
import { KeywordMatch } from './_components/KeywordMatch';

export default function JobMatchPage() {
  const { ready } = useMemberGate();
  const user = useAuthStore((s) => s.user);
  const [quick, setQuick] = useState(false);
  if (!ready || !user) return <MemberLoading />;
  if (quick) return <KeywordMatch key={user.id} owner={user} onBack={() => setQuick(false)} />;
  return (
    <ToolPage className="max-w-[860px]">
      <PageHeader title="Job Match" description="Open remote jobs that fit your CV, with the reasons and what is still missing." />
      <CvMatches key={user.id} ownerId={user.id} />
      <div className="mt-8 border-t border-line pt-5">
        <p className="text-[14px] text-ink-3">Found a job somewhere else? Compare its ad with your skills. This works without AI, as often as you like.</p>
        <Button variant="secondary" className="mt-3 w-full sm:w-auto" onClick={() => setQuick(true)}>
          <FileSearch className="h-4 w-4" aria-hidden="true" /> Compare with one job ad
        </Button>
      </div>
    </ToolPage>
  );
}
