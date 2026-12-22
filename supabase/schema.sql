-- Run once in Supabase: Dashboard > SQL Editor
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transcript text,
  language_code text,
  created_at timestamptz not null default now()
);
create table if not exists public.schemes (
  id text primary key,
  title text not null,
  description text,
  benefits text,
  eligibility_criteria jsonb not null default '{}'::jsonb,
  required_documents jsonb not null default '[]'::jsonb,
  application_deadline text,
  source_url text,
  updated_at timestamptz not null default now()
);

-- Only the backend (secret key) may touch these tables. RLS on with no policies
-- means the public key and signed-in browsers get nothing.
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.schemes  enable row level security;
revoke all on public.profiles, public.sessions, public.schemes from anon, authenticated;
grant all on public.profiles, public.sessions, public.schemes to service_role;
