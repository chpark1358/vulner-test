create table if not exists public.vulnerabilities (
  code text primary key,
  title text not null,
  category text not null,
  severity text not null,
  summary text not null,
  os text[],
  tags text[],
  markdown_path text not null,
  updated_at timestamptz,
  source_pdf text,
  source_markdown text,
  created_at timestamptz not null default now()
);

create index if not exists vulnerabilities_category_idx on public.vulnerabilities (category);
create index if not exists vulnerabilities_severity_idx on public.vulnerabilities (severity);
create index if not exists vulnerabilities_os_gin_idx on public.vulnerabilities using gin (os);
create index if not exists vulnerabilities_tags_gin_idx on public.vulnerabilities using gin (tags);

alter table public.vulnerabilities enable row level security;

drop policy if exists "vulnerabilities_select_public" on public.vulnerabilities;
create policy "vulnerabilities_select_public"
on public.vulnerabilities
for select
to anon, authenticated
using (true);

grant select on public.vulnerabilities to anon, authenticated;

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  page_size integer not null default 10 check (page_size between 1 and 100),
  favorites text[] not null default '{}',
  search_history text[] not null default '{}',
  recent_items text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own"
on public.user_settings
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own"
on public.user_settings
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own"
on public.user_settings
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own"
on public.user_settings
for delete
to authenticated
using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_settings to authenticated;

insert into storage.buckets (id, name, public)
values
  ('markdown', 'markdown', true),
  ('pdfs', 'pdfs', true),
  ('scripts', 'scripts', false)
on conflict (id) do update set
  public = excluded.public;

drop policy if exists "markdown_read_public" on storage.objects;
create policy "markdown_read_public"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'markdown');

drop policy if exists "pdfs_read_public" on storage.objects;
create policy "pdfs_read_public"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'pdfs');

drop policy if exists "scripts_read_authenticated" on storage.objects;
create policy "scripts_read_authenticated"
on storage.objects
for select
to authenticated
using (bucket_id = 'scripts');
