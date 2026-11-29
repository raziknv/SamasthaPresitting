-- =====================================================================
--  Samastha Ulama Sammelanam — Pravasi Ustad Pre-Sitting Registration
--  Run this whole file once in: Supabase Dashboard → SQL Editor → New query → Run
-- =====================================================================

-- ---------- 1. Registrations table ----------
create table if not exists public.sm_registrations (
  id                      bigint generated always as identity primary key,
  created_at              timestamptz not null default now(),

  samastha_membership_no  text not null,             -- 1. മെമ്പർഷിപ്പ് നമ്പർ
  name                    text not null,             -- 2. പേര്
  whatsapp                text not null,             -- 3. സമസ്ത മെമ്പർഷിപ്പിന് നൽകിയ വാട്സ്ആപ്പ് നമ്പർ
  mekhala                 text not null,             -- 4. മേഖല
  has_icf_membership      boolean not null default false, -- 5. ഐസിഎഫ് മെമ്പർഷിപ്പ് ഉണ്ടോ?
  icf_membership_no       text,                      --    ഉണ്ടെങ്കിൽ നമ്പർ
  country                 text not null,             -- 6. ഐസിഎഫ് മെമ്പർഷിപ്പ് രാജ്യം
  chapter                 text,                      --    ചാപ്റ്റർ (Saudi only)
  region                  text not null,             -- 7. റീജിയൻ
  division                text,                      -- 8. ഡിവിഷൻ (blank if none)
  unit                    text not null,             -- 9. യൂണിറ്റ്
  position                text not null,             -- 10. സ്ഥാനം

  constraint chk_lengths check (
        char_length(samastha_membership_no) between 1 and 50
    and char_length(name)      between 2 and 150
    and char_length(whatsapp)  between 7 and 25
    and char_length(mekhala)   between 1 and 150
    and char_length(country)   <= 80
    and char_length(region)    <= 120
    and char_length(unit)      <= 120
    and char_length(position)  between 1 and 150
    and coalesce(char_length(icf_membership_no), 0) <= 50
    and coalesce(char_length(chapter), 0)  <= 80
    and coalesce(char_length(division), 0) <= 120
  ),
  constraint chk_icf_no check (
    (has_icf_membership and coalesce(trim(icf_membership_no), '') <> '')
    or (not has_icf_membership and icf_membership_no is null)
  )
);

-- One registration per Samastha membership number (case/space-insensitive)
create unique index if not exists sm_registrations_membership_unique
  on public.sm_registrations (upper(trim(samastha_membership_no)));

create index if not exists sm_registrations_created_idx on public.sm_registrations (created_at desc);
create index if not exists sm_registrations_country_idx on public.sm_registrations (country, region);

-- ---------- 2. Admin list ----------
-- Only emails listed here can view / export / delete registrations.
create table if not exists public.sm_admin_users (
  email text primary key,
  added_at timestamptz not null default now()
);

create or replace function public.sm_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.sm_admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- ---------- 3. Row Level Security ----------
alter table public.sm_registrations enable row level security;
alter table public.sm_admin_users  enable row level security;

drop policy if exists "sm_public_can_submit"   on public.sm_registrations;
drop policy if exists "sm_admins_can_read"     on public.sm_registrations;
drop policy if exists "sm_admins_can_update"   on public.sm_registrations;
drop policy if exists "sm_admins_can_delete"   on public.sm_registrations;
drop policy if exists "sm_admins_see_admin_list" on public.sm_admin_users;

-- Anyone (the public form) may INSERT, but can never read anything back.
create policy "sm_public_can_submit" on public.sm_registrations
  for insert to anon, authenticated
  with check (true);

create policy "sm_admins_can_read" on public.sm_registrations
  for select to authenticated using (public.sm_is_admin());

create policy "sm_admins_can_update" on public.sm_registrations
  for update to authenticated using (public.sm_is_admin()) with check (public.sm_is_admin());

create policy "sm_admins_can_delete" on public.sm_registrations
  for delete to authenticated using (public.sm_is_admin());

create policy "sm_admins_see_admin_list" on public.sm_admin_users
  for select to authenticated using (public.sm_is_admin());

-- Table privileges (RLS above still applies on top of these)
revoke all on public.sm_registrations from anon, authenticated;
grant insert (samastha_membership_no, name, whatsapp, mekhala, has_icf_membership,
              icf_membership_no, country, chapter, region, division, unit, position)
  on public.sm_registrations to anon, authenticated;
grant select, update, delete on public.sm_registrations to authenticated;
revoke all on public.sm_admin_users from anon;
grant select on public.sm_admin_users to authenticated;
grant execute on function public.sm_is_admin() to anon, authenticated;

-- ---------- 4. Add your admin(s) ----------
-- 1) Supabase Dashboard → Authentication → Users → "Add user" → "Create new user"
--    (enter email + password, tick "Auto Confirm User")
-- 2) Then run (change the email):
-- insert into public.sm_admin_users (email) values ('admin@example.com');
