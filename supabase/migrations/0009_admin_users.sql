-- Admin accounts for /admin: one row per program admin, plus emailed
-- set-password links (password reset and new-admin invite).
--
-- These are STAFF records, not student data. Students stay anonymous: nothing
-- here links to saved_results. Supabase Auth stays unused; the app hashes
-- passwords itself (scrypt) and keeps its own signed session cookie.
--
-- RLS is on with no policies, so the anon key can neither read nor write.
-- Every access goes through the app's server code with the service role key,
-- same as saved_results (0003).

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and length(email) <= 254),
  -- scrypt$N$r$p$salt$hash. Never the password itself.
  password_hash text not null,
  -- Bumped on every password change, which signs that admin out everywhere.
  session_version int not null default 1,
  failed_attempts int not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  password_changed_at timestamptz not null default now(),
  created_by uuid references public.admin_users (id) on delete set null
);

create unique index if not exists admin_users_email_key
  on public.admin_users (email);

create table if not exists public.admin_password_resets (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.admin_users (id) on delete cascade,
  -- sha256 hex of the emailed token. The token itself is never stored.
  token_hash text not null unique,
  purpose text not null check (purpose in ('reset', 'invite')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists admin_password_resets_admin_idx
  on public.admin_password_resets (admin_id, created_at desc);

alter table public.admin_users enable row level security;
alter table public.admin_password_resets enable row level security;

-- First admin: inserts only while the table is empty, so two first sign-ins
-- at once cannot both win. Returns the new id, or null if an admin exists.
create or replace function public.bootstrap_first_admin(
  p_email text,
  p_hash text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('admin_users'));
  if exists (select 1 from public.admin_users) then
    return null;
  end if;
  insert into public.admin_users (email, password_hash)
  values (lower(p_email), p_hash)
  returning id into new_id;
  return new_id;
end;
$$;

-- Remove an admin, never yourself and never the last one. The check and the
-- delete share one lock so two removals at once cannot empty the table.
create or replace function public.remove_admin(
  p_target uuid,
  p_actor uuid
) returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('admin_users'));
  if p_target = p_actor then
    return 'self';
  end if;
  if (select count(*) from public.admin_users) <= 1 then
    return 'last';
  end if;
  delete from public.admin_users where id = p_target;
  if not found then
    return 'missing';
  end if;
  return 'ok';
end;
$$;

-- Spend a set-password token and set the new hash in one statement-sequence.
-- Returns the admin id, or null for any failure (unknown, used or expired),
-- so callers cannot tell the cases apart.
create or replace function public.consume_admin_reset(
  p_token_hash text,
  p_new_hash text
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
begin
  update public.admin_password_resets
     set used_at = now()
   where token_hash = p_token_hash
     and used_at is null
     and expires_at > now()
  returning admin_id into target;

  if target is null then
    return null;
  end if;

  update public.admin_users
     set password_hash = p_new_hash,
         session_version = session_version + 1,
         failed_attempts = 0,
         locked_until = null,
         password_changed_at = now()
   where id = target;

  -- Any other link sent earlier is now dead.
  update public.admin_password_resets
     set used_at = now()
   where admin_id = target and used_at is null;

  return target;
end;
$$;

-- security definer bypasses RLS, so only the service role may call these.
revoke all on function public.bootstrap_first_admin(text, text) from public, anon, authenticated;
revoke all on function public.remove_admin(uuid, uuid) from public, anon, authenticated;
revoke all on function public.consume_admin_reset(text, text) from public, anon, authenticated;
grant execute on function public.bootstrap_first_admin(text, text) to service_role;
grant execute on function public.remove_admin(uuid, uuid) to service_role;
grant execute on function public.consume_admin_reset(text, text) to service_role;
