-- SpeekEnglish – initial schema.
-- Every table uses Row Level Security: a user only sees and changes their own rows.
-- No server secret is needed: Vercel functions act with the user's own JWT.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  level text check (level in ('A1', 'A2', 'B1', 'B2', 'C1')),
  level_confidence real check (level_confidence between 0 and 1),
  level_source text check (level_source in ('test', 'manual', 'auto')),
  settings jsonb not null default '{}'::jsonb,
  onboarding_done boolean not null default false,
  groq_key_hint text, -- e.g. "gsk_…a1B2" (never the key itself)
  level_suggestion_dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "profiles: insert own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));

-- Create a profile automatically for every new user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

-- ---------- placement tests ----------
create table if not exists public.placement_tests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  self_level text,
  quiz_level text,
  quiz_score real,
  speaking_level text,
  speaking jsonb,          -- per-skill scores, metrics, AI feedback
  final_level text not null check (final_level in ('A1', 'A2', 'B1', 'B2', 'C1')),
  confidence real,
  created_at timestamptz not null default now()
);
alter table public.placement_tests enable row level security;
create index if not exists placement_tests_user on public.placement_tests (user_id, created_at desc);
create policy "placement: read own" on public.placement_tests for select to authenticated using (user_id = (select auth.uid()));
create policy "placement: insert own" on public.placement_tests for insert to authenticated with check (user_id = (select auth.uid()));

-- ---------- sessions (meetings and coach trainings) ----------
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id text not null,   -- the local entry key (ISO date) – makes history import idempotent
  mode text not null default 'meeting' check (mode in ('meeting', 'coach')),
  title text,
  started_at timestamptz not null,
  duration_sec integer,
  transcript jsonb not null default '[]'::jsonb,
  report jsonb,
  coach_stats jsonb,
  config jsonb,
  level text,               -- estimated level from the report
  score real,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
alter table public.sessions enable row level security;
create index if not exists sessions_user on public.sessions (user_id, started_at desc);
create policy "sessions: read own" on public.sessions for select to authenticated using (user_id = (select auth.uid()));
create policy "sessions: insert own" on public.sessions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "sessions: update own" on public.sessions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "sessions: delete own" on public.sessions for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- daily usage (shown to the user; counted by the API) ----------
create table if not exists public.daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  requests integer not null default 0,
  tokens integer not null default 0,
  audio_seconds real not null default 0,
  primary key (user_id, day)
);
alter table public.daily_usage enable row level security;
create policy "usage: read own" on public.daily_usage for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.bump_usage(p_requests integer default 1, p_tokens integer default 0, p_audio real default 0)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.daily_usage (user_id, requests, tokens, audio_seconds)
  values (auth.uid(), greatest(p_requests, 0), greatest(p_tokens, 0), greatest(p_audio, 0))
  on conflict (user_id, day) do update set
    requests = public.daily_usage.requests + excluded.requests,
    tokens = public.daily_usage.tokens + excluded.tokens,
    audio_seconds = public.daily_usage.audio_seconds + excluded.audio_seconds;
end $$;
revoke all on function public.bump_usage(integer, integer, real) from public, anon;
grant execute on function public.bump_usage(integer, integer, real) to authenticated;

-- ---------- the user's Groq key, encrypted at rest in Supabase Vault ----------
-- Only the owner can set/read/delete it, through these functions. The vault table itself is not exposed.
create or replace function public.set_my_groq_key(p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); sid uuid;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  if p_key !~ '^gsk_[A-Za-z0-9]{20,}$' then raise exception 'invalid key format'; end if;
  select id into sid from vault.secrets where name = 'groq:' || uid;
  if sid is null then
    perform vault.create_secret(p_key, 'groq:' || uid, 'Groq API key of user ' || uid);
  else
    perform vault.update_secret(sid, p_key);
  end if;
  update public.profiles set groq_key_hint = 'gsk_…' || right(p_key, 4) where id = uid;
end $$;

create or replace function public.get_my_groq_key()
returns text language sql security definer set search_path = '' stable as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'groq:' || auth.uid() and auth.uid() is not null limit 1;
$$;

create or replace function public.delete_my_groq_key()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return; end if;
  delete from vault.secrets where name = 'groq:' || auth.uid();
  update public.profiles set groq_key_hint = null where id = auth.uid();
end $$;

revoke all on function public.set_my_groq_key(text) from public, anon;
revoke all on function public.get_my_groq_key() from public, anon;
revoke all on function public.delete_my_groq_key() from public, anon;
grant execute on function public.set_my_groq_key(text) to authenticated;
grant execute on function public.get_my_groq_key() to authenticated;
grant execute on function public.delete_my_groq_key() to authenticated;

-- ---------- account deletion (GDPR) ----------
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  delete from vault.secrets where name = 'groq:' || uid;
  delete from auth.users where id = uid; -- cascades to profiles, sessions, tests, usage
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Defaults for anonymous access: nothing.
revoke all on all tables in schema public from anon;
