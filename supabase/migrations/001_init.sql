create extension if not exists pgcrypto;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'employee' check (role in ('employee', 'admin')),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.office_config (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  latitude double precision not null,
  longitude double precision not null,
  radius_meters integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  date date not null default current_date,
  check_in_at timestamptz,
  check_out_at timestamptz,
  check_in_photo_url text,
  check_out_photo_url text,
  check_in_latitude double precision,
  check_in_longitude double precision,
  check_out_latitude double precision,
  check_out_longitude double precision,
  status text default 'present' check (status in ('present', 'late', 'absent')),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create index if not exists attendance_logs_user_id_date_idx
on public.attendance_logs (user_id, date desc);

alter table public.profiles enable row level security;
alter table public.office_config enable row level security;
alter table public.attendance_logs enable row level security;

drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
on public.profiles
for select
using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_self_employee_only" on public.profiles;
create policy "profiles_insert_self_employee_only"
on public.profiles
for insert
with check (auth.uid() = id and role = 'employee');

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin"
on public.profiles
for update
using (auth.uid() = id or public.is_admin())
with check (auth.uid() = id or public.is_admin());

drop policy if exists "attendance_select_self_or_admin" on public.attendance_logs;
create policy "attendance_select_self_or_admin"
on public.attendance_logs
for select
using (user_id = auth.uid() or public.is_admin());

drop policy if exists "attendance_insert_self" on public.attendance_logs;
create policy "attendance_insert_self"
on public.attendance_logs
for insert
with check (user_id = auth.uid());

drop policy if exists "attendance_update_self_or_admin" on public.attendance_logs;
create policy "attendance_update_self_or_admin"
on public.attendance_logs
for update
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

drop policy if exists "office_select_authenticated" on public.office_config;
create policy "office_select_authenticated"
on public.office_config
for select
using (auth.uid() is not null);

drop policy if exists "office_admin_insert" on public.office_config;
create policy "office_admin_insert"
on public.office_config
for insert
with check (public.is_admin());

drop policy if exists "office_admin_update" on public.office_config;
create policy "office_admin_update"
on public.office_config
for update
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "office_admin_delete" on public.office_config;
create policy "office_admin_delete"
on public.office_config
for delete
using (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'attendance-photos',
  'attendance-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "storage_select_own_or_admin" on storage.objects;
create policy "storage_select_own_or_admin"
on storage.objects
for select
using (
  bucket_id = 'attendance-photos'
  and (
    public.is_admin()
    or auth.uid()::text = split_part(name, '/', 1)
  )
);

drop policy if exists "storage_insert_own" on storage.objects;
create policy "storage_insert_own"
on storage.objects
for insert
with check (
  bucket_id = 'attendance-photos'
  and auth.uid()::text = split_part(name, '/', 1)
);

drop policy if exists "storage_update_own_or_admin" on storage.objects;
create policy "storage_update_own_or_admin"
on storage.objects
for update
using (
  bucket_id = 'attendance-photos'
  and (
    public.is_admin()
    or auth.uid()::text = split_part(name, '/', 1)
  )
)
with check (
  bucket_id = 'attendance-photos'
  and (
    public.is_admin()
    or auth.uid()::text = split_part(name, '/', 1)
  )
);

drop policy if exists "storage_delete_own_or_admin" on storage.objects;
create policy "storage_delete_own_or_admin"
on storage.objects
for delete
using (
  bucket_id = 'attendance-photos'
  and (
    public.is_admin()
    or auth.uid()::text = split_part(name, '/', 1)
  )
);
