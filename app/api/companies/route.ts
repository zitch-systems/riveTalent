// app/api/companies/route.ts — the employer directory as JSON, for Pro members.
import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getRequesterPlan, canSeeCompanyName } from '@/lib/auth/requester-plan';
import { allCompanies } from '@/lib/jobs/companies';
import { logError } from '@/lib/log';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const requesterPlan = await getRequesterPlan(await createServerSupabaseClient());
    if (!canSeeCompanyName(requesterPlan)) {
      return NextResponse.json(
        { error: 'A Pro subscription is required to browse employers.' },
        { status: 403 },
      );
    }
    const companies = await allCompanies();
    return NextResponse.json({ companies, total: companies.length });
  } catch (err: any) {
    logError({ event: 'companies.get_failed', error: err?.message ?? String(err) });
    return NextResponse.json(
      { error: 'Failed to load companies', companies: [], total: 0 },
      { status: 500 },
    );
  }
}
