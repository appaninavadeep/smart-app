-- SMART LIFE HUB — Initial Production Database Schema
-- Covers all 14 required tables, indexes, triggers, strict RLS policies, and private Storage bucket policies.

create extension if not exists "pgcrypto";

-- Helper: auto-update updated_at column
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 1),
  email text not null unique,
  avatar_url text,
  daily_reminder_time time not null default '08:00:00',
  theme_preference text not null default 'dark' check (theme_preference in ('dark', 'light', 'system')),
  view_mode text not null default '3d' check (view_mode in ('3d', '2d')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. user_languages (all 22 Eighth Schedule Indian languages + English)
create table if not exists public.user_languages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  language_code text not null check (language_code in (
    'en','hi','kn','ml','ta','te','bn','mr','gu','pa','or','as',
    'ur','sa','kok','mai','ne','sd','ks','doi','mni','brx','sat'
  )),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, language_code)
);
create index if not exists idx_user_languages_user_id on public.user_languages(user_id);

-- 3. goals
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 1),
  description text default '',
  total_workload integer not null check (total_workload > 0),
  completed_workload integer not null default 0 check (completed_workload >= 0),
  unit_type text not null default 'units' check (char_length(trim(unit_type)) >= 1),
  start_date date not null default current_date,
  deadline date not null,
  daily_reminder_time time not null default '08:00:00',
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (deadline >= start_date),
  check (completed_workload <= total_workload)
);
create index if not exists idx_goals_user_id_status on public.goals(user_id, status);
create index if not exists idx_goals_deadline on public.goals(user_id, deadline);

-- 4. daily_tasks
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_date date not null,
  target_amount integer not null check (target_amount >= 0),
  completed_amount integer not null default 0 check (completed_amount >= 0),
  range_start integer,
  range_end integer,
  status text not null default 'pending' check (status in ('pending', 'completed', 'partial', 'missed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (goal_id, task_date)
);
create index if not exists idx_daily_tasks_user_date on public.daily_tasks(user_id, task_date);
create index if not exists idx_daily_tasks_goal_id on public.daily_tasks(goal_id);

-- 5. goal_progress
create table if not exists public.goal_progress (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  log_date date not null default current_date,
  units_completed integer not null check (units_completed > 0),
  notes text default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_goal_progress_goal_date on public.goal_progress(goal_id, log_date);
create index if not exists idx_goal_progress_user_id on public.goal_progress(user_id);

-- 6. vocabulary (shared curated catalog)
create table if not exists public.vocabulary (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null check (category in (
    'Daily Greetings', 'Food', 'Travel', 'Numbers', 'Education',
    'Technology', 'Family', 'Shopping', 'Business', 'Daily Conversations'
  )),
  english_word text not null,
  part_of_speech text not null default 'noun',
  meaning text not null,
  example_sentence text,
  difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  created_at timestamptz not null default now()
);
create index if not exists idx_vocabulary_category on public.vocabulary(category);

-- 7. vocabulary_translations
create table if not exists public.vocabulary_translations (
  id uuid primary key default gen_random_uuid(),
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  language_code text not null check (language_code in (
    'en','hi','kn','ml','ta','te','bn','mr','gu','pa','or','as',
    'ur','sa','kok','mai','ne','sd','ks','doi','mni','brx','sat'
  )),
  native_script text not null,
  transliteration text not null,
  suggested_correction text,
  verified boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vocabulary_id, language_code)
);
create index if not exists idx_vocab_trans_vocab_id on public.vocabulary_translations(vocabulary_id);
create index if not exists idx_vocab_trans_lang on public.vocabulary_translations(language_code);

-- 8. user_favorites
create table if not exists public.user_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, vocabulary_id)
);
create index if not exists idx_user_favorites_user_id on public.user_favorites(user_id);
create index if not exists idx_user_favorites_vocab_id on public.user_favorites(vocabulary_id);

-- 9. learning_history
create table if not exists public.learning_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vocabulary_id uuid not null references public.vocabulary(id) on delete cascade,
  action text not null check (action in ('searched', 'listened', 'learned', 'reviewed')),
  learned_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists idx_learning_history_user_date on public.learning_history(user_id, learned_date);
create index if not exists idx_learning_history_vocab_id on public.learning_history(vocabulary_id);

-- 10. quiz_results
create table if not exists public.quiz_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  quiz_type text not null check (quiz_type in ('flashcards', 'mcq', 'translation', 'match', 'pronunciation', 'daily_test')),
  score integer not null check (score >= 0),
  total_questions integer not null check (total_questions > 0),
  accuracy numeric(5,2) generated always as (round((score::numeric / total_questions::numeric) * 100, 2)) stored,
  completed_at timestamptz not null default now()
);
create index if not exists idx_quiz_results_user_id on public.quiz_results(user_id, completed_at desc);

-- 11. document_folders
create table if not exists public.document_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 1),
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, name)
);
create index if not exists idx_doc_folders_user_id on public.document_folders(user_id);

-- 12. documents
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  folder_id uuid references public.document_folders(id) on delete set null,
  title text not null check (char_length(trim(title)) >= 1),
  storage_path text not null,
  mime_type text not null default 'application/pdf',
  file_size_bytes bigint not null check (file_size_bytes >= 0),
  page_count integer not null default 1 check (page_count >= 1),
  source text not null default 'upload' check (source in ('scanner', 'upload')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_documents_user_id on public.documents(user_id, created_at desc);
create index if not exists idx_documents_folder_id on public.documents(folder_id);

-- 13. notification_preferences
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  browser_enabled boolean not null default false,
  push_enabled boolean not null default false,
  daily_goal_reminders boolean not null default true,
  language_challenge_reminders boolean not null default true,
  deadline_alerts boolean not null default true,
  reminder_time time not null default '08:00:00',
  timezone text not null default 'Asia/Kolkata',
  updated_at timestamptz not null default now()
);

-- 14. push_subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists idx_push_subs_user_id on public.push_subscriptions(user_id);

-- Updated-at triggers
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_goals_updated_at before update on public.goals
  for each row execute function public.set_updated_at();
create trigger trg_daily_tasks_updated_at before update on public.daily_tasks
  for each row execute function public.set_updated_at();
create trigger trg_documents_updated_at before update on public.documents
  for each row execute function public.set_updated_at();
create trigger trg_vocab_trans_updated_at before update on public.vocabulary_translations
  for each row execute function public.set_updated_at();
create trigger trg_notif_prefs_updated_at before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- Enable RLS on ALL 14 tables
alter table public.profiles enable row level security;
alter table public.user_languages enable row level security;
alter table public.goals enable row level security;
alter table public.daily_tasks enable row level security;
alter table public.goal_progress enable row level security;
alter table public.vocabulary enable row level security;
alter table public.vocabulary_translations enable row level security;
alter table public.user_favorites enable row level security;
alter table public.learning_history enable row level security;
alter table public.quiz_results enable row level security;
alter table public.document_folders enable row level security;
alter table public.documents enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;

-- RLS Policies: profiles
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

-- RLS Policies: user_languages
create policy "user_languages_select_own" on public.user_languages
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_languages_insert_own" on public.user_languages
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_languages_update_own" on public.user_languages
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "user_languages_delete_own" on public.user_languages
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: goals
create policy "goals_select_own" on public.goals
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "goals_insert_own" on public.goals
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "goals_update_own" on public.goals
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "goals_delete_own" on public.goals
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: daily_tasks
create policy "daily_tasks_select_own" on public.daily_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "daily_tasks_insert_own" on public.daily_tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "daily_tasks_update_own" on public.daily_tasks
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "daily_tasks_delete_own" on public.daily_tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: goal_progress
create policy "goal_progress_select_own" on public.goal_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "goal_progress_insert_own" on public.goal_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "goal_progress_delete_own" on public.goal_progress
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: shared vocabulary (read-only for everyone; corrections tracked via user_favorites/notes)
create policy "vocabulary_read_all" on public.vocabulary
  for select to anon, authenticated using (true);
create policy "vocab_translations_read_all" on public.vocabulary_translations
  for select to anon, authenticated using (true);

-- RLS Policies: user_favorites
create policy "user_favorites_select_own" on public.user_favorites
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "user_favorites_insert_own" on public.user_favorites
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "user_favorites_delete_own" on public.user_favorites
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: learning_history
create policy "learning_history_select_own" on public.learning_history
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "learning_history_insert_own" on public.learning_history
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "learning_history_delete_own" on public.learning_history
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: quiz_results
create policy "quiz_results_select_own" on public.quiz_results
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "quiz_results_insert_own" on public.quiz_results
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- RLS Policies: document_folders
create policy "doc_folders_select_own" on public.document_folders
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "doc_folders_insert_own" on public.document_folders
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "doc_folders_update_own" on public.document_folders
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "doc_folders_delete_own" on public.document_folders
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: documents
create policy "documents_select_own" on public.documents
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "documents_insert_own" on public.documents
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "documents_update_own" on public.documents
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "documents_delete_own" on public.documents
  for delete to authenticated using ((select auth.uid()) = user_id);

-- RLS Policies: notification_preferences
create policy "notif_prefs_select_own" on public.notification_preferences
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "notif_prefs_insert_own" on public.notification_preferences
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "notif_prefs_update_own" on public.notification_preferences
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- RLS Policies: push_subscriptions
create policy "push_subs_select_own" on public.push_subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "push_subs_insert_own" on public.push_subscriptions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "push_subs_delete_own" on public.push_subscriptions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 15. vocab_corrections (community accuracy contributions)
create table if not exists public.vocab_corrections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vocab_slug text not null,
  language_code text not null check (language_code in (
    'en','hi','kn','ml','ta','te','bn','mr','gu','pa','or','as',
    'ur','sa','kok','mai','ne','sd','ks','doi','mni','brx','sat'
  )),
  suggested_native text not null,
  suggested_transliteration text not null,
  note text default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_vocab_corrections_user_id on public.vocab_corrections(user_id);
alter table public.vocab_corrections enable row level security;

create policy "vocab_corrections_select_own" on public.vocab_corrections
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "vocab_corrections_insert_own" on public.vocab_corrections
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Private Storage Bucket: documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  52428800,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Storage RLS (INSERT + SELECT + UPDATE + DELETE scoped to user UUID folder prefix)
create policy "vault_storage_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "vault_storage_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "vault_storage_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "vault_storage_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
