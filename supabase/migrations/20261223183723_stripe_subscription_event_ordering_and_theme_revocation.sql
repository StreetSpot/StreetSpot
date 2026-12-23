begin;

create table if not exists private.stripe_subscription_status_pending (
  subscription_id text primary key,
  customer_id text,
  status text not null check (status in ('active','inactive','past_due','canceled')),
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

revoke all on table private.stripe_subscription_status_pending from public, anon, authenticated;
grant select, insert, update, delete on table private.stripe_subscription_status_pending to service_role;

create or replace function private.enforce_vendor_theme_entitlement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  target_user_id uuid;
  selected_theme text;
  theme_is_allowed boolean;
begin
  if tg_op = 'DELETE' then
    target_user_id := old.user_id;
  else
    target_user_id := new.user_id;
  end if;

  select theme_key into selected_theme
  from public.vendor_branding_preferences
  where user_id = target_user_id;

  if selected_theme is null or selected_theme = 'default' then
    return null;
  end if;

  select exists (
    select 1
    from public.account_entitlements e
    where e.user_id = target_user_id
      and (
        (e.status = 'active' and (e.current_period_end is null or e.current_period_end > now()))
        or (e.status = 'past_due' and e.current_period_end is not null and e.current_period_end > now())
      )
      and (
        (selected_theme = 'street_style' and e.feature in ('theme_street_style','theme_creator','theme_brand_studio'))
        or (selected_theme = 'creator' and e.feature in ('theme_creator','theme_brand_studio'))
        or (selected_theme = 'brand_studio' and e.feature = 'theme_brand_studio')
      )
  ) into theme_is_allowed;

  if not theme_is_allowed then
    update public.vendor_branding_preferences
    set theme_key = 'default', updated_at = now()
    where user_id = target_user_id;

    update public.vendors
    set theme_key = 'default', updated_at = now()
    where owner_id = target_user_id and theme_key = selected_theme;
  end if;

  return null;
end;
$function$;

revoke all on function private.enforce_vendor_theme_entitlement() from public, anon, authenticated;

drop trigger if exists trg_enforce_vendor_theme_entitlement on public.account_entitlements;
create trigger trg_enforce_vendor_theme_entitlement
after insert or update or delete on public.account_entitlements
for each row execute function private.enforce_vendor_theme_entitlement();

CREATE OR REPLACE FUNCTION public.sync_stripe_entitlement(p_shared_secret text, p_event_id text, p_action text, p_user_id uuid DEFAULT NULL::uuid, p_feature text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_customer_id text DEFAULT NULL::text, p_subscription_id text DEFAULT NULL::text, p_period_end timestamp with time zone DEFAULT NULL::timestamp with time zone, p_payment_intent_id text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  affected_users uuid[];
  pending_status record;
begin
  if p_shared_secret is null or not exists (
    select 1 from private.stripe_webhook_config c
    where c.id = true and c.shared_secret = p_shared_secret
  ) then
    raise exception using errcode = '42501', message = 'Webhook sync authorization failed';
  end if;

  if p_event_id is null or char_length(p_event_id) < 8 or char_length(p_event_id) > 255 then
    raise exception using errcode = '22023', message = 'Invalid event id';
  end if;
  if p_action not in ('upsert','subscription_status','revoke_payment','ignore') then
    raise exception using errcode = '22023', message = 'Invalid sync action';
  end if;

  insert into private.stripe_webhook_events(event_id) values (p_event_id) on conflict do nothing;
  if not found then return true; end if;
  if p_action = 'ignore' then return true; end if;

  if p_action = 'upsert' then
    if p_user_id is null or p_feature not in (
      'vendor_bronze','vendor_silver','vendor_gold','vendor_lifetime',
      'theme_street_style','theme_creator','theme_brand_studio',
      'event_hosting_invite','event_hosting_hosted','event_hosting_signature'
    ) or p_status not in ('active','inactive','past_due','canceled') then
      raise exception using errcode = '22023', message = 'Invalid entitlement payload';
    end if;

    if p_feature = 'vendor_lifetime' and p_status = 'active' then
      update public.account_entitlements
      set status = 'inactive', updated_at = now()
      where user_id = p_user_id
        and feature in ('vendor_bronze','vendor_silver','vendor_gold')
        and status in ('active','past_due');
    elsif p_feature in ('vendor_bronze','vendor_silver','vendor_gold') and p_status = 'active' then
      update public.account_entitlements
      set status = 'inactive', updated_at = now()
      where user_id = p_user_id
        and feature in ('vendor_bronze','vendor_silver','vendor_gold')
        and feature <> p_feature
        and status = 'active';
    end if;

    insert into public.account_entitlements (
      user_id, feature, status, stripe_customer_id, stripe_subscription_id,
      current_period_end, stripe_payment_intent_id, stripe_revocation_reason, updated_at
    ) values (
      p_user_id, p_feature, p_status, p_customer_id, p_subscription_id,
      p_period_end, p_payment_intent_id, null, now()
    )
    on conflict (user_id, feature) do update set
      status = excluded.status,
      stripe_customer_id = coalesce(excluded.stripe_customer_id, public.account_entitlements.stripe_customer_id),
      stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.account_entitlements.stripe_subscription_id),
      current_period_end = case
        when excluded.feature = 'vendor_lifetime' then null
        else coalesce(excluded.current_period_end, public.account_entitlements.current_period_end)
      end,
      stripe_payment_intent_id = coalesce(excluded.stripe_payment_intent_id, public.account_entitlements.stripe_payment_intent_id),
      stripe_revocation_reason = null,
      updated_at = now();

    -- Stripe may deliver customer.subscription.created before checkout.session.completed.
    -- Apply the queued subscription state after the authenticated checkout entitlement exists.
    if p_subscription_id is not null then
      select * into pending_status
      from private.stripe_subscription_status_pending
      where subscription_id = p_subscription_id
      for update;
      if found then
        update public.account_entitlements
        set status = pending_status.status,
            current_period_end = coalesce(pending_status.current_period_end, current_period_end),
            stripe_customer_id = coalesce(pending_status.customer_id, stripe_customer_id),
            updated_at = now()
        where user_id = p_user_id
          and feature = p_feature
          and stripe_subscription_id = p_subscription_id;
        delete from private.stripe_subscription_status_pending
        where subscription_id = p_subscription_id;
      end if;
    end if;

    if p_feature in ('vendor_bronze','vendor_silver','vendor_gold','vendor_lifetime') then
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
            when 'vendor_lifetime' then 4
            when 'vendor_gold' then 3
            when 'vendor_silver' then 2
            when 'vendor_bronze' then 1
            else 0
          end desc
          limit 1
        ),
        updated_at = now()
      where v.owner_id = p_user_id;

      update public.vendor_locations l set is_live = false, updated_at = now()
      where l.is_live and exists (
        select 1 from public.vendors v
        where v.id = l.vendor_id and v.owner_id = p_user_id
          and not private.has_active_vendor_subscription(v.owner_id)
      );
    end if;
    return true;
  end if;

  if p_action = 'subscription_status' then
    if p_subscription_id is null or p_status not in ('active','inactive','past_due','canceled') then
      raise exception using errcode = '22023', message = 'Invalid subscription status payload';
    end if;

    with changed as (
      update public.account_entitlements
      set status = p_status,
          current_period_end = coalesce(p_period_end, current_period_end),
          stripe_customer_id = coalesce(p_customer_id, stripe_customer_id),
          updated_at = now()
      where stripe_subscription_id = p_subscription_id
      returning user_id
    )
    select array_agg(distinct user_id) into affected_users from changed;

    -- Preserve subscription state if this event arrives before checkout creates its entitlement.
    if affected_users is null then
      insert into private.stripe_subscription_status_pending (
        subscription_id, customer_id, status, current_period_end, updated_at
      ) values (
        p_subscription_id, p_customer_id, p_status, p_period_end, now()
      )
      on conflict (subscription_id) do update set
        customer_id = coalesce(excluded.customer_id, private.stripe_subscription_status_pending.customer_id),
        status = excluded.status,
        current_period_end = coalesce(excluded.current_period_end, private.stripe_subscription_status_pending.current_period_end),
        updated_at = now();
    end if;

    if affected_users is not null then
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
            when 'vendor_lifetime' then 4
            when 'vendor_gold' then 3
            when 'vendor_silver' then 2
            when 'vendor_bronze' then 1
            else 0
          end desc
          limit 1
        ),
        updated_at = now()
      where v.owner_id = any(affected_users);

      update public.vendor_locations l set is_live = false, updated_at = now()
      where l.is_live and exists (
        select 1 from public.vendors v
        where v.id = l.vendor_id and v.owner_id = any(affected_users)
          and not private.has_active_vendor_subscription(v.owner_id)
      );
    end if;
    return true;
  end if;

  if p_action = 'revoke_payment' then
    if p_payment_intent_id is null or p_status not in ('refunded','disputed') then
      raise exception using errcode = '22023', message = 'Invalid payment revocation payload';
    end if;

    with changed as (
      update public.account_entitlements
      set status = 'inactive',
          stripe_revocation_reason = p_status,
          updated_at = now()
      where stripe_payment_intent_id = p_payment_intent_id
        and status in ('active','past_due')
      returning user_id, feature
    )
    select array_agg(distinct user_id) into affected_users
    from changed
    where feature in ('vendor_bronze','vendor_silver','vendor_gold','vendor_lifetime');

    if affected_users is not null then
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
            when 'vendor_lifetime' then 4
            when 'vendor_gold' then 3
            when 'vendor_silver' then 2
            when 'vendor_bronze' then 1
            else 0
          end desc
          limit 1
        ),
        updated_at = now()
      where v.owner_id = any(affected_users);

      update public.vendor_locations l set is_live = false, updated_at = now()
      where l.is_live and exists (
        select 1 from public.vendors v
        where v.id = l.vendor_id and v.owner_id = any(affected_users)
          and not private.has_active_vendor_subscription(v.owner_id)
      );
    end if;
    return true;
  end if;

  return true;
end;
$function$
;

commit;
