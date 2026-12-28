// app/api/admin/users/[id]/restore-subscription/route.ts
// Admin escape-hatch for restoring a paid plan that got wiped — typically
// from the old applications-route auto-downgrade bug (fix in 4610193) or a
// failed webhook. The rules are in lib/admin/paid-time.ts.
//
// Body: { plan: 'daily' | 'pro' | 'pro_annual' }
import { NextRequest, NextResponse } from 'next/server';
import { createAdminSupabaseClient } from '@/lib/supabase/server';
import { recordAdminAction } from '@/lib/admin/audit';
import { requireAdmin } from '@/lib/admin/auth';
import { givePaidTime, type PaidTime } from '@/lib/admin/paid-time';
import { isValidPlan } from '@/lib/paystack/plans';
import { logError, logInfo } from '@/lib/log';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.res;
  const { id } = await params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Invalid user id' }, { status: 400 });
  }

  let body: { plan?: string } = {};
  try { body = await req.json(); } catch {}
  const plan = body.plan;
  if (!plan || !isValidPlan(plan)) {
    return NextResponse.json({ error: 'plan must be one of daily, pro, pro_annual' }, { status: 400 });
  }

  const supabase = createAdminSupabaseClient();

  // Verify the user exists before touching anything
  const { data: profile } = await supabase
    .from('profiles')
    .select('email, role, plan, plan_expires_at')
    .eq('id', id)
    .maybeSingle();
  if (!profile) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  if (profile.role === 'admin') {
    return NextResponse.json({ error: 'Cannot restore subscription for an admin (admins have permanent access)' }, { status: 400 });
  }

  let given: PaidTime;
  try {
    given = await givePaidTime(supabase, id, plan);
  } catch (e) {
    // Log the raw Postgres message for ops, ship a generic shape.
    logError({ event: 'admin.restore_subscription.failed', admin_email: auth.adminEmail, target_user_id: id, error: e instanceof Error ? e.message : String(e) });
    return NextResponse.json(
      { error: 'Subscription restoration failed; no success was recorded.' },
      { status: 500 },
    );
  }

  logInfo({ event: 'admin.subscription_restored', admin_email: auth.adminEmail, target_user_id: id, target_email: profile.email, plan });
  await recordAdminAction({
    adminId:    auth.adminId,
    adminEmail: auth.adminEmail,
    action:     'user.restore_subscription',
    targetType: 'user',
    targetId:   id,
    metadata:   {
      plan, tier: given.plan, expires_at: given.expires_at, email: profile.email,
      previous_plan: given.previous_plan ?? profile.plan,
      previous_expires_at: given.previous_expires_at ?? profile.plan_expires_at,
      extended_existing: !!given.extended_existing,
    },
  });

  return NextResponse.json({
    success:    true,
    plan:       given.plan,
    billing:    given.billing,
    expires_at: given.expires_at,
  });
}
