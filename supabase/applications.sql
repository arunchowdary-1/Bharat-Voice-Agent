-- Run once in Supabase: Dashboard > SQL Editor
create table if not exists public.applications (
  user_id uuid not null references auth.users(id) on delete cascade,
  scheme_id text not null,
  status text not null default 'saved' check (status in ('saved', 'applied')),
  updated_at timestamptz not null default now(),
  primary key (user_id, scheme_id)
);
-- Only the backend (secret key) may touch this table
alter table public.applications enable row level security;
revoke all on public.applications from anon, authenticated;
grant all on public.applications to service_role;
