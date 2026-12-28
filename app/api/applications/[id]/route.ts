// app/api/applications/[id]/route.ts — a member's own status and note on one application
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { authenticateRequest } from '@/lib/auth/request-auth';
import { resolvePlan } from '@/lib/auth/plan';
import { HIDDEN_COMPANY_LABEL } from '@/lib/jobs/company-mask';
import { applicationUpdateSchema } from '@/lib/api-schemas';
import { applicationSteps } from '@/lib/member/application-steps';
import { logError, logWarn } from '@/lib/log';

const notFound = () => NextResponse.json({ error: 'Application not found' }, { status: 404 });

function refusal(error: z.ZodError): string {
  const issue = error.issues[0];
  if (issue?.code === 'unrecognized_keys') return 'Only status and notes can be changed';
  if (issue?.path[0] === 'status') return 'Invalid status';
  if (issue?.path[0] === 'notes') return 'Notes must be text of up to 2,000 characters';
  return 'Send a status or notes to change';
}

// ── PATCH /api/applications/[id] — { status?, notes? } ───────────────────
// Cookie session or the app's bearer token. Every read and write goes through
// the caller's own client, so row security applies as well as the user_id filter.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await authenticateRequest(req);
    if (!auth.ok) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { user, supabase } = auth;

    const { id } = await params;
    if (!z.guid().safeParse(id).success) {
      return NextResponse.json({ error: 'Invalid application id' }, { status: 400 });
    }
    const parsed = applicationUpdateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: refusal(parsed.error) }, { status: 400 });
    }
    const { status, notes } = parsed.data;

    const { data: profile, error: profileError } = await supabase.from('profiles')
      .select('plan, role, plan_expires_at, suspended').eq('id', user.id).maybeSingle();
    if (profileError) throw new Error(profileError.message);
    if (profile?.suspended === true) {
      return NextResponse.json({ error: 'Account suspended' }, { status: 403 });
    }

    const changes: Record<string, unknown> = {};
    if (notes !== undefined) changes.notes = notes || null;
    if (status) {
      const { data: current, error } = await supabase.from('applications')
        .select('status, steps, applied_at').eq('id', id).eq('user_id', user.id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!current) return notFound();
      changes.status = status;
      changes.steps = applicationSteps(status, current.steps, {
        from: current.status, appliedAt: current.applied_at, now: new Date().toISOString(),
      });
    }

    const { data: row, error } = await supabase.from('applications')
      .update(changes).eq('id', id).eq('user_id', user.id).select().maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return notFound();

    // The employer's name is not stored on the row; Pro and admin get it from
    // the job. The change is saved by now, so a failed read only hides it.
    const plan = resolvePlan({ role: profile?.role, dbPlan: profile?.plan, planExpiresAt: profile?.plan_expires_at });
    let job: { title?: string | null; company?: string | null; logo?: string | null } | null = null;
    if (plan === 'pro' || plan === 'admin') {
      const { data, error: jobError } = await createAdminSupabaseClient().from('jobs')
        .select('title, company, logo').eq('id', row.job_id).maybeSingle();
      if (jobError) logWarn({ event: 'applications.identity_failed', job_id: row.job_id, error: jobError.message });
      job = data;
    }

    // The same shape GET /api/applications answers with.
    return NextResponse.json({
      application: {
        id:           row.id,
        jobId:        row.job_id,
        jobTitle:     job?.title ?? row.job_title,
        company:      job?.company ?? HIDDEN_COMPANY_LABEL,
        companyLogo:  job?.logo ?? null,
        status:       row.status ?? 'applied',
        appliedAt:    row.applied_at,
        updatedAt:    row.updated_at,
        autoApplied:  row.auto_applied ?? false,
        steps:        row.steps ?? [],
        notes:        row.notes ?? '',
      },
    });
  } catch (err: any) {
    logError({ event: 'applications.patch_failed', error: err?.message ?? String(err) });
    return NextResponse.json({ error: 'The server couldn’t save it. Please try again.' }, { status: 500 });
  }
}
