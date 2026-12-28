-- ============================================================================
-- Coffee LeBlanc Web — Optional Multi-User Cloud Sync Schema (Supabase / Postgres)
-- License: MIT
--
-- Run this SQL once in your Supabase SQL Editor if you want optional cloud
-- synchronization across devices. Without it, Coffee LeBlanc Web runs 100%
-- Local-First in the browser (IndexedDB).
-- ============================================================================

create table if not exists public.coffee_workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  schema_version integer not null default 1,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Enable strict Row-Level Security so users can ONLY access their own workspace.
alter table public.coffee_workspaces enable row level security;

drop policy if exists "Users can read own coffee workspace" on public.coffee_workspaces;
create policy "Users can read own coffee workspace"
  on public.coffee_workspaces
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own coffee workspace" on public.coffee_workspaces;
create policy "Users can insert own coffee workspace"
  on public.coffee_workspaces
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own coffee workspace" on public.coffee_workspaces;
create policy "Users can update own coffee workspace"
  on public.coffee_workspaces
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own coffee workspace" on public.coffee_workspaces;
create policy "Users can delete own coffee workspace"
  on public.coffee_workspaces
  for delete
  using (auth.uid() = user_id);

-- Automatic updated_at maintenance trigger
create or replace function public.touch_coffee_workspace_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_coffee_workspaces_updated_at on public.coffee_workspaces;
create trigger trg_coffee_workspaces_updated_at
  before update on public.coffee_workspaces
  for each row
  execute function public.touch_coffee_workspace_updated_at();
