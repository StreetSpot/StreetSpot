begin;

alter table public.vendors
  add column if not exists theme_key text not null default 'default';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.vendors'::regclass
      and conname = 'vendors_theme_key_check'
  ) then
    alter table public.vendors
      add constraint vendors_theme_key_check
      check (theme_key in ('default', 'street_style', 'creator', 'brand_studio'));
  end if;
end
$$;

create table if not exists public.vendor_branding_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme_key text not null default 'default'
    check (theme_key in ('default', 'street_style', 'creator', 'brand_studio')),
  updated_at timestamptz not null default now()
);

alter table public.vendor_branding_preferences enable row level security;
revoke all on table public.vendor_branding_preferences from public, anon, authenticated;
grant select, insert, update on table public.vendor_branding_preferences to authenticated;

drop policy if exists vendor_branding_preferences_select_own on public.vendor_branding_preferences;
drop policy if exists vendor_branding_preferences_insert_own on public.vendor_branding_preferences;
drop policy if exists vendor_branding_preferences_update_own on public.vendor_branding_preferences;

create policy vendor_branding_preferences_select_own
  on public.vendor_branding_preferences for select
  using (user_id = (select auth.uid()));

create policy vendor_branding_preferences_insert_own
  on public.vendor_branding_preferences for insert
  with check (user_id = (select auth.uid()));

create policy vendor_branding_preferences_update_own
  on public.vendor_branding_preferences for update
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function private.publish_vendor(
  p_name text,
  p_description text,
  p_category text,
  p_lat double precision,
  p_lng double precision,
  p_closing_time text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  new_vendor_id uuid;
  selected_theme text;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;

  if not private.has_active_vendor_subscription((select auth.uid())) then
    raise exception using errcode = '42501', message = 'An active StreetSpot vendor subscription is required to go live';
  end if;

  if p_name is null or char_length(trim(p_name)) not between 1 and 160 then
    raise exception using errcode = '22023', message = 'Invalid business name';
  end if;

  if p_description is null or char_length(trim(p_description)) < 20 then
    raise exception using errcode = '22023', message = 'Add an accurate description of at least 20 characters before publishing';
  end if;

  if char_length(p_description) > 2000 then
    raise exception using errcode = '22023', message = 'Description is too long';
  end if;

  if p_lat is null or p_lat < -90 or p_lat > 90 or p_lng is null or p_lng < -180 or p_lng > 180 then
    raise exception using errcode = '22023', message = 'Invalid coordinates';
  end if;

  if p_closing_time is null or p_closing_time !~ '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$' then
    raise exception using errcode = '22023', message = 'Invalid closing time';
  end if;

  select theme_key into selected_theme
  from public.vendor_branding_preferences
  where user_id = (select auth.uid());

  insert into public.vendors (
    owner_id, name, description, category, is_live, closing_time,
    is_premium, theme_key, updated_at
  )
  values (
    (select auth.uid()), trim(p_name), coalesce(trim(p_description), ''),
    coalesce(nullif(trim(p_category), ''), 'vendor'), true, p_closing_time,
    true, coalesce(selected_theme, 'default'), now()
  )
  returning id into new_vendor_id;

  insert into public.vendor_locations (vendor_id, latitude, longitude, is_live, updated_at)
  values (new_vendor_id, p_lat, p_lng, true, now())
  on conflict (vendor_id) do update
    set latitude = excluded.latitude,
        longitude = excluded.longitude,
        is_live = true,
        updated_at = now();

  return new_vendor_id;
end;
$function$;

commit;
