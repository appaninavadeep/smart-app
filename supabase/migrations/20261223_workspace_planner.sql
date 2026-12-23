-- Smart Life Hub: Notion-inspired Workspace, Block Editor, Databases & Tasks Schema
-- Apply in Supabase SQL Editor when enabling cloud sync for Workspace Studio.

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('personal','academic','professional','project')),
  icon text not null default 'home',
  description text default '',
  archived boolean not null default false,
  favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_email text not null,
  role text not null check (role in ('owner','editor','viewer')),
  created_at timestamptz not null default now(),
  unique (workspace_id, user_email)
);

create table if not exists public.workspace_pages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  parent_id uuid references public.workspace_pages(id) on delete cascade,
  title text not null default 'Untitled Page',
  icon text not null default 'file',
  is_folder boolean not null default false,
  favorite boolean not null default false,
  tags text[] not null default '{}',
  blocks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.smart_databases (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  kind text not null,
  properties jsonb not null default '[]'::jsonb,
  default_view text not null default 'table',
  created_at timestamptz not null default now()
);

create table if not exists public.smart_database_records (
  id uuid primary key default gen_random_uuid(),
  database_id uuid not null references public.smart_databases(id) on delete cascade,
  title text not null,
  values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.planner_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  description text default '',
  status text not null default 'To Do',
  priority text not null default 'Medium',
  category text default 'General',
  tags text[] not null default '{}',
  due_date date,
  recurring text not null default 'none',
  subtasks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_pages enable row level security;
alter table public.smart_databases enable row level security;
alter table public.smart_database_records enable row level security;
alter table public.planner_tasks enable row level security;

create policy "Owners manage workspaces" on public.workspaces
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "Owners manage workspace pages" on public.workspace_pages
  for all using (
    exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

create policy "Owners manage smart databases" on public.smart_databases
  for all using (
    exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );

create policy "Owners manage database records" on public.smart_database_records
  for all using (
    exists (
      select 1 from public.smart_databases d
      join public.workspaces w on w.id = d.workspace_id
      where d.id = database_id and w.owner_id = auth.uid()
    )
  );

create policy "Owners manage planner tasks" on public.planner_tasks
  for all using (
    exists (select 1 from public.workspaces w where w.id = workspace_id and w.owner_id = auth.uid())
  );
