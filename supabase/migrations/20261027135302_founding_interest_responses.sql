-- Store interest survey responses separately from user accounts and vendor listings.
-- Public clients have no direct table privileges. Writes occur through the server-only service role.
begin;

create table if not exists public.founding_interest_responses (
  id uuid primary key default gen_random_uuid(),
  business_type text not null check (business_type in (
    'Brick-and-mortar business', 'Mobile vendor or food truck', 'Artisan or maker',
    'Pop-up or market seller', 'Service provider or event organizer', 'Other'
  )),
  interest_level text not null check (interest_level in ('Interested', 'Maybe, depending on the terms', 'Not interested')),
  preferred_benefit text not null check (preferred_benefit in (
    'Customers finding my current location', 'A discoverable map pin', 'Events and pop-up visibility',
    'Business profile and customer communication', 'Business analytics', 'Other'
  )),
  hours_readiness text not null check (hours_readiness in ('Yes', 'Maybe, if reminders are available', 'No')),
  state text check (state is null or state in (
    'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY','DC'
  )),
  business_name text check (business_name is null or char_length(business_name) <= 160),
  email text check (email is null or char_length(email) <= 254),
  marketing_consent boolean not null default false,
  marketing_status text not null default 'not_requested' check (marketing_status in ('not_requested', 'pending_verification', 'verified', 'unsubscribed')),
  headline_variant text not null default 'A' check (headline_variant in ('A', 'B')),
  source text not null default 'founding-10000-landing-page',
  created_at timestamptz not null default now()
);

create index if not exists founding_interest_created_at_idx on public.founding_interest_responses (created_at desc);
create index if not exists founding_interest_state_idx on public.founding_interest_responses (state);
create index if not exists founding_interest_type_idx on public.founding_interest_responses (business_type);
create index if not exists founding_interest_variant_idx on public.founding_interest_responses (headline_variant);

alter table public.founding_interest_responses enable row level security;
revoke all on table public.founding_interest_responses from anon, authenticated, public;
grant all on table public.founding_interest_responses to service_role;

commit;
