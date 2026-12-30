-- Harden the public seeded-vendor RPC without removing its intended public discovery access.
-- All relations in the function are schema-qualified, so an empty search_path is safe.
alter function public.get_public_seeded_vendor_catalog(text[])
  set search_path = '';

revoke execute on function public.get_public_seeded_vendor_catalog(text[])
  from public, service_role;
grant execute on function public.get_public_seeded_vendor_catalog(text[])
  to anon, authenticated;

-- This helper is used only by RLS policies, which pass auth.uid() as target_user_id.
-- Bind the lookup to the caller's own user ID to prevent a direct-RPC boolean oracle
-- if the private schema is ever added to the Data API exposed-schema list.
create or replace function private.has_paid_event_hosting(
  target_event_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select target_user_id is not null
    and target_user_id = (select auth.uid())
    and exists (
      select 1
      from public.event_hosting_purchases p
      where p.event_id = target_event_id
        and p.user_id = target_user_id
        and p.status = 'paid'
    );
$function$;

revoke all on function private.has_paid_event_hosting(uuid, uuid)
  from public, anon, service_role;
grant execute on function private.has_paid_event_hosting(uuid, uuid)
  to authenticated;
