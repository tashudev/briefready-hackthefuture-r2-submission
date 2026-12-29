-- Dedicated BriefReady schema migration. Run only in its own Supabase project.
create table public.briefready_projects (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check (char_length(title) between 1 and 120),
 created_at timestamptz not null default now()
);
create table public.briefready_revisions (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.briefready_projects(id) on delete cascade,
 archive jsonb not null check (jsonb_typeof(archive) = 'object' and octet_length(archive::text) <= 1000000),
 created_at timestamptz not null default now()
);
create index briefready_projects_owner_idx on public.briefready_projects(owner_id);
create index briefready_revisions_project_idx on public.briefready_revisions(project_id, created_at desc);
alter table public.briefready_projects enable row level security;
alter table public.briefready_revisions enable row level security;
revoke all on public.briefready_projects, public.briefready_revisions from anon, authenticated;
grant select, insert, delete on public.briefready_projects to authenticated;
grant select, insert on public.briefready_revisions to authenticated;
create policy project_owner_read on public.briefready_projects for select to authenticated using ((select auth.uid()) = owner_id);
create policy project_owner_insert on public.briefready_projects for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy project_owner_delete on public.briefready_projects for delete to authenticated using ((select auth.uid()) = owner_id);
create policy revision_owner_read on public.briefready_revisions for select to authenticated using (
 exists (select 1 from public.briefready_projects p where p.id = project_id and p.owner_id = (select auth.uid()))
);
create policy revision_owner_insert on public.briefready_revisions for insert to authenticated with check (
 exists (select 1 from public.briefready_projects p where p.id = project_id and p.owner_id = (select auth.uid()))
);
-- No anonymous access, update, or direct revision deletion. Owner may erase the entire project.
