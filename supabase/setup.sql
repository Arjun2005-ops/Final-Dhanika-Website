create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated, anon;

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  type text not null,
  badge text not null default '',
  description text not null default '',
  image text not null default '',
  video text not null default '',
  prices jsonb not null default '{"single":0,"double":0,"triple":0}'::jsonb,
  original_prices jsonb not null default '{"single":0,"double":0,"triple":0}'::jsonb,
  rating numeric not null default 0,
  reviews_count integer not null default 0,
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.store_sections (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  media_url text not null default '',
  media_type text not null default 'image' check (media_type in ('image', 'video')),
  page text not null default 'home' check (page in ('home', 'shop', 'both')),
  button_label text not null default '',
  button_url text not null default '',
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

create or replace function public.store_has_products()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.products);
$$;

revoke all on function public.store_has_products() from public;
grant execute on function public.store_has_products() to anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.products, public.store_sections to anon, authenticated;
grant select on public.admin_users to authenticated;
grant insert, update, delete on public.products, public.store_sections to authenticated;

alter table public.admin_users enable row level security;
alter table public.products enable row level security;
alter table public.store_sections enable row level security;

drop policy if exists "Admins can view admin list" on public.admin_users;
create policy "Admins can view admin list" on public.admin_users
  for select to authenticated using (public.is_store_admin());

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products" on public.products
  for select to anon, authenticated using (active or public.is_store_admin());
drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products" on public.products
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

drop policy if exists "Public can read active sections" on public.store_sections;
create policy "Public can read active sections" on public.store_sections
  for select to anon, authenticated using (active or public.is_store_admin());
drop policy if exists "Admins can manage sections" on public.store_sections;
create policy "Admins can manage sections" on public.store_sections
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'store-media',
  'store-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view store media" on storage.objects;
create policy "Public can view store media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'store-media');
drop policy if exists "Admins can upload store media" on storage.objects;
create policy "Admins can upload store media" on storage.objects
  for insert to authenticated with check (bucket_id = 'store-media' and public.is_store_admin());
drop policy if exists "Admins can update store media" on storage.objects;
create policy "Admins can update store media" on storage.objects
  for update to authenticated using (bucket_id = 'store-media' and public.is_store_admin())
  with check (bucket_id = 'store-media' and public.is_store_admin());
drop policy if exists "Admins can delete store media" on storage.objects;
create policy "Admins can delete store media" on storage.objects
  for delete to authenticated using (bucket_id = 'store-media' and public.is_store_admin());
