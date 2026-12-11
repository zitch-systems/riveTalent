-- migration_v82_claim_push_token.sql
--
-- M5 (audit 2026-12-11). device_push_tokens.token is unique and the app
-- upserted it with onConflict:'token', but RLS (migration_v37) only lets a user
-- update their OWN rows. On a shared device, the second account's upsert hit
-- the first account's row and failed silently, so account A kept receiving
-- job alerts on a phone that B is now signed into.
--
-- A device token identifies a physical device, and whoever is signed in on it
-- now is its owner. claim_push_token() registers the token for the caller,
-- reassigning it from any previous owner. It only ever writes auth.uid() as the
-- owner, so it can't attach a token to someone else.
--
-- Called by mobile/src/lib/push-token.ts. Idempotent.
create or replace function public.claim_push_token(p_token text, p_platform text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  -- Only Expo push tokens (what the app registers); bounded length.
  if p_token is null
     or length(p_token) > 255
     or p_token !~ '^Expo(nent)?PushToken\[[^]]+\]$' then
    raise exception 'invalid push token' using errcode = '22023';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android', 'web') then
    raise exception 'invalid platform' using errcode = '22023';
  end if;

  insert into public.device_push_tokens as t (user_id, token, platform, updated_at)
  values (v_uid, p_token, p_platform, now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        updated_at = now();
end;
$$;

revoke all on function public.claim_push_token(text, text) from public, anon;
grant execute on function public.claim_push_token(text, text) to authenticated;
