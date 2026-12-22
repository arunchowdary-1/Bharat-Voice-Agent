-- Run once in Supabase: Dashboard > SQL Editor
create table if not exists public.usage_counts (
  key text not null,
  day date not null,
  count integer not null default 0,
  primary key (key, day)
);
alter table public.usage_counts enable row level security;
revoke all on public.usage_counts from anon, authenticated;
grant all on public.usage_counts to service_role;

create or replace function public.bump_usage(p_key text, p_day date) returns integer
language sql set search_path = public as $$
  insert into public.usage_counts (key, day, count) values (p_key, p_day, 1)
  on conflict (key, day) do update set count = usage_counts.count + 1
  returning count;
$$;
revoke all on function public.bump_usage(text, date) from public, anon, authenticated;
grant execute on function public.bump_usage(text, date) to service_role;
