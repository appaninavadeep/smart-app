-- Sync full learning progress (stage_records, day_streak, matrix history/vocab) and workspace state across devices
-- Also remove the restrictive unlocked_level <= 6 cap since curriculum supports infinite units.

alter table public.user_learning_progress
  drop constraint if exists user_learning_progress_unlocked_level_check;

alter table public.user_learning_progress
  add constraint user_learning_progress_unlocked_level_check
  check (unlocked_level >= 1);

alter table public.user_learning_progress
  add column if not exists stage_records jsonb not null default '{}'::jsonb,
  add column if not exists day_streak jsonb not null default '{}'::jsonb,
  add column if not exists matrix_history jsonb not null default '[]'::jsonb,
  add column if not exists matrix_saved_vocab jsonb not null default '[]'::jsonb;

create table if not exists public.user_workspace_state (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_workspace_state enable row level security;

create policy "user_workspace_state_select_own" on public.user_workspace_state
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "user_workspace_state_insert_own" on public.user_workspace_state
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "user_workspace_state_update_own" on public.user_workspace_state
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_workspace_state_delete_own" on public.user_workspace_state
  for delete to authenticated using ((select auth.uid()) = user_id);

create trigger trg_user_workspace_state_updated_at
  before update on public.user_workspace_state
  for each row execute function public.set_updated_at();
