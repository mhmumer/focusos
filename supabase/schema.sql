-- FOCUS OS: private cloud storage for one signed-in user per account.
-- Run this entire file in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.focus_os_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.focus_os_data enable row level security;

-- Users can only read, create, or update their own study data.
drop policy if exists "Users can read their own FOCUS OS data" on public.focus_os_data;
create policy "Users can read their own FOCUS OS data"
  on public.focus_os_data for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own FOCUS OS data" on public.focus_os_data;
create policy "Users can insert their own FOCUS OS data"
  on public.focus_os_data for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own FOCUS OS data" on public.focus_os_data;
create policy "Users can update their own FOCUS OS data"
  on public.focus_os_data for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Only authenticated sessions need access. RLS still limits each row to its owner.
revoke all on table public.focus_os_data from anon;
grant select, insert, update on table public.focus_os_data to authenticated;
