// supabase/functions/delete-account/index.ts
//
// Permanently deletes the signed-in user's account (the in-app account-deletion
// flow required by Apple / Google). Verifies the caller's JWT, then deletes
// their stored files, user-owned rows + the auth user (profiles cascade from
// auth.users) with the service role. Admins can't self-delete (web parity).
//
// Deploy: supabase functions deploy delete-account
// No extra secrets needed — SUPABASE_URL / SUPABASE_ANON_KEY /
// SUPABASE_SERVICE_ROLE_KEY are injected into every function by default.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.106.1';
import { removeUserFiles } from './remove-user-files.ts';

// User-owned rows to clear before the auth user (service role bypasses RLS).
// Done explicitly so deletion succeeds whether or not every FK has ON DELETE
// CASCADE. `profiles` is deliberately NOT here: it cascades from auth.users,
// so it disappears together with the auth user and a failed deleteUser can
// never leave an auth account with no profile row.
const OWNED: [table: string, column: string][] = [
  ['device_push_tokens', 'user_id'],
  ['saved_jobs', 'user_id'],
  ['applications', 'user_id'],
  ['referrals', 'referrer_id'],
];

// Generic message for every server-side failure; details go to the logs only.
const FAILED = 'Account deletion failed. Please try again.';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return Response.json({ error: 'Sign in first.' }, { status: 401 });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // Identify the caller from their JWT.
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });

  // Delete with the service role.
  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  // Admins must be demoted by another admin first (matches the web route
  // app/api/profile/delete-account): keeps the panel from losing its operator.
  const { data: profile, error: profileErr } = await admin.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profileErr) {
    console.error('delete-account: profile read failed', user.id, profileErr);
    return Response.json({ error: FAILED }, { status: 500 });
  }
  if (profile?.role === 'admin') {
    return Response.json({ error: 'Admin accounts must be demoted by another admin before deletion.' }, { status: 400 });
  }

  // Stored CVs and profile photos are not rows, so deleting the user does not
  // reach them. Remove them first and stop if that fails: nothing has changed
  // yet, so the user can retry, whereas deleting the account first would orphan
  // the files with no one left to ask.
  try {
    await removeUserFiles(admin, user.id);
  } catch (e) {
    console.error('delete-account: could not remove stored files', user.id, e);
    return Response.json({ error: 'Could not remove your files. Please try again.' }, { status: 500 });
  }

  // Mark any subscription cancelled (like the web route) so a later payment
  // event doesn't try to update a row that points at a deleted user.
  const { error: subErr } = await admin
    .from('subscriptions')
    .update({ status: 'cancelled', updated_at: new Date().toISOString() })
    .eq('user_id', user.id);
  if (subErr) {
    console.error('delete-account: subscription cancel failed', user.id, subErr);
    return Response.json({ error: FAILED }, { status: 500 });
  }

  // Stop at the first failed delete: deleting the auth user after a partial
  // cleanup would hide the failure. Everything up to here is safe to retry.
  for (const [table, column] of OWNED) {
    const { error } = await admin.from(table).delete().eq(column, user.id);
    if (error) {
      console.error(`delete-account: deleting ${table} rows failed`, user.id, error);
      return Response.json({ error: FAILED }, { status: 500 });
    }
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    // Admin SDK messages can include internal gateway detail: log, don't return.
    console.error('delete-account: deleteUser failed', user.id, error);
    return Response.json({ error: FAILED }, { status: 500 });
  }

  return Response.json({ ok: true });
});
