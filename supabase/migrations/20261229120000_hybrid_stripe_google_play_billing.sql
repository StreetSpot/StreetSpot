begin;

-- Provider-neutral billing fields. Existing rows are Stripe-originated; legacy Stripe columns
-- remain available so the existing webhook and entitlement consumers continue to work.
alter table public.account_entitlements
  add column if not exists billing_provider text not null default 'stripe'
    check (billing_provider in ('stripe','google_play')),
  add column if not exists provider_customer_id text,
  add column if not exists provider_subscription_id text,
  add column if not exists purchase_token text,
  add column if not exists product_id text,
  add column if not exists sku text,
  add column if not exists management_platform text not null default 'web'
    check (management_platform in ('web','google_play')),
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists canceled_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists revocation_reason text;

update public.account_entitlements
set billing_provider = 'stripe',
    provider_customer_id = coalesce(provider_customer_id, stripe_customer_id),
    provider_subscription_id = coalesce(provider_subscription_id, stripe_subscription_id),
    sku = coalesce(sku, feature),
    management_platform = 'web'
where stripe_customer_id is not null
   or stripe_subscription_id is not null
   or stripe_payment_intent_id is not null;

-- Keep Stripe-originated rows provider-neutral without changing the existing Stripe RPC contract.
create or replace function private.sync_stripe_billing_provider_columns()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.stripe_customer_id is not null
     or new.stripe_subscription_id is not null
     or new.stripe_payment_intent_id is not null then
    if tg_op = 'INSERT' then
      new.provider_customer_id := null;
      new.provider_subscription_id := null;
      new.cancel_at_period_end := false;
      new.canceled_at := null;
      new.refunded_at := null;
    elsif old.billing_provider <> 'stripe'
       or old.stripe_subscription_id is distinct from new.stripe_subscription_id
       or old.stripe_payment_intent_id is distinct from new.stripe_payment_intent_id then
      new.provider_customer_id := null;
      new.provider_subscription_id := null;
      new.cancel_at_period_end := false;
      new.canceled_at := null;
      new.refunded_at := null;
    end if;
    new.billing_provider := 'stripe';
    new.provider_customer_id := coalesce(new.stripe_customer_id, new.provider_customer_id);
    new.provider_subscription_id := coalesce(new.stripe_subscription_id, new.provider_subscription_id);
    new.purchase_token := null;
    new.product_id := null;
    new.sku := new.feature;
    new.management_platform := 'web';
    new.revocation_reason := new.stripe_revocation_reason;
    if new.stripe_revocation_reason = 'refunded' then
      new.refunded_at := coalesce(new.refunded_at, now());
    end if;
  end if;
  return new;
end;
$function$;

revoke all on function private.sync_stripe_billing_provider_columns() from public, anon, authenticated;
drop trigger if exists trg_sync_stripe_billing_provider_columns on public.account_entitlements;
create trigger trg_sync_stripe_billing_provider_columns
before insert or update on public.account_entitlements
for each row execute function private.sync_stripe_billing_provider_columns();

create index if not exists account_entitlements_provider_subscription_idx
  on public.account_entitlements (billing_provider, provider_subscription_id)
  where provider_subscription_id is not null;
create unique index if not exists account_entitlements_purchase_token_uidx
  on public.account_entitlements (purchase_token)
  where purchase_token is not null;

-- Durable Play purchase ledger supports RTDN lookup even after a user changes tiers.
create table if not exists public.google_play_purchase_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  billing_provider text not null default 'google_play' check (billing_provider = 'google_play'),
  feature text not null,
  product_id text not null,
  sku text not null,
  product_type text not null check (product_type in ('subscription','one_time')),
  purchase_token text not null unique,
  provider_order_id text,
  status text not null check (status in ('pending','active','past_due','canceled','inactive','refunded','revoked')),
  current_period_end timestamptz,
  auto_renewing boolean,
  cancel_at_period_end boolean not null default false,
  acknowledged boolean not null default false,
  canceled_at timestamptz,
  refunded_at timestamptz,
  revocation_reason text,
  event_id uuid references public.private_events(id) on delete set null,
  raw_state text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.google_play_purchase_records enable row level security;
revoke all on public.google_play_purchase_records from public, anon, authenticated;
grant all on public.google_play_purchase_records to service_role;
create index if not exists google_play_purchase_records_user_feature_idx
  on public.google_play_purchase_records (user_id, feature, status);
create index if not exists google_play_purchase_records_expiry_idx
  on public.google_play_purchase_records (current_period_end)
  where current_period_end is not null;

create table if not exists public.google_play_rtdn_events (
  message_id text primary key,
  processed_at timestamptz not null default now()
);
alter table public.google_play_rtdn_events enable row level security;
revoke all on public.google_play_rtdn_events from public, anon, authenticated;
grant all on public.google_play_rtdn_events to service_role;

alter table public.event_hosting_purchases
  alter column stripe_event_id drop not null,
  add column if not exists billing_provider text not null default 'stripe'
    check (billing_provider in ('stripe','google_play')),
  add column if not exists provider_customer_id text,
  add column if not exists provider_subscription_id text,
  add column if not exists purchase_token text,
  add column if not exists product_id text,
  add column if not exists sku text,
  add column if not exists current_period_end timestamptz,
  add column if not exists canceled_at timestamptz,
  add column if not exists refunded_at timestamptz,
  add column if not exists revocation_reason text,
  add column if not exists google_play_purchase_token text,
  add column if not exists google_play_product_id text,
  add column if not exists provider_order_id text;
create unique index if not exists event_hosting_purchases_google_token_uidx
  on public.event_hosting_purchases (google_play_purchase_token)
  where google_play_purchase_token is not null;
create unique index if not exists event_hosting_purchases_purchase_token_uidx
  on public.event_hosting_purchases (purchase_token)
  where purchase_token is not null;

-- Recalculate vendor map publication from the unified entitlement row, regardless of provider.
create or replace function private.refresh_vendor_entitlement_projection()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_user_id uuid;
begin
  if tg_op = 'DELETE' then
    target_user_id := old.user_id;
  else
    target_user_id := new.user_id;
  end if;

  update public.vendors v set
    is_premium = private.has_active_vendor_subscription(v.owner_id),
    is_live = case when private.has_active_vendor_subscription(v.owner_id) then v.is_live else false end,
    premium_tier = (
      select case e.feature
        when 'vendor_lifetime' then 'gold'
        when 'vendor_gold' then 'gold'
        when 'vendor_silver' then 'silver'
        when 'vendor_bronze' then 'bronze'
      end
      from public.account_entitlements e
      where e.user_id = v.owner_id
        and e.feature in ('vendor_lifetime','vendor_bronze','vendor_silver','vendor_gold')
        and (
          (e.feature = 'vendor_lifetime' and e.status = 'active')
          or (e.status = 'active' and (e.current_period_end is null or e.current_period_end > now()))
          or (e.status = 'past_due' and e.current_period_end is not null and e.current_period_end > now())
        )
      order by case e.feature
        when 'vendor_lifetime' then 4 when 'vendor_gold' then 3
        when 'vendor_silver' then 2 when 'vendor_bronze' then 1 else 0
      end desc
      limit 1
    ),
    updated_at = now()
  where v.owner_id = target_user_id;

  update public.vendor_locations l set is_live = false, updated_at = now()
  where l.is_live and exists (
    select 1 from public.vendors v
    where v.id = l.vendor_id and v.owner_id = target_user_id
      and not private.has_active_vendor_subscription(v.owner_id)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$;

revoke all on function private.refresh_vendor_entitlement_projection() from public, anon, authenticated;
drop trigger if exists trg_refresh_vendor_entitlement_projection on public.account_entitlements;
create trigger trg_refresh_vendor_entitlement_projection
after insert or update or delete on public.account_entitlements
for each row execute function private.refresh_vendor_entitlement_projection();

commit;
