-- Preserve Overture/provider licensing provenance outside owner-editable vendor profiles.
-- The table lives in the existing private schema and is not exposed through PostgREST.

create table private.vendor_source_provenance (
  vendor_id uuid primary key,
  source_record_id text not null,
  source_release text not null,
  source_provider text not null,
  source_resource text,
  source_version text,
  source_license text not null,
  source_confidence numeric(5,4),
  source_metadata jsonb not null default '[]'::jsonb,
  attribution_notice text not null,
  imported_at timestamptz not null default now(),
  constraint vendor_source_provenance_metadata_array
    check (jsonb_typeof(source_metadata) = 'array'),
  constraint vendor_source_provenance_confidence_range
    check (source_confidence is null or source_confidence between 0 and 1)
);

comment on table private.vendor_source_provenance is
  'Immutable importer-owned source and license provenance for seeded vendor candidates. Not exposed through the Data API.';
comment on column private.vendor_source_provenance.source_metadata is
  'Normalized provider/resource/version/license records from the upstream Overture Places source metadata.';

alter table private.vendor_source_provenance enable row level security;

revoke all on table private.vendor_source_provenance from public, anon, authenticated, service_role;
grant usage on schema private to service_role;
grant select on table private.vendor_source_provenance to service_role;

create or replace function public.store_vendor_source_provenance(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, private
as $function$
declare
  inserted_count integer := 0;
  request_role text;
begin
  request_role := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
    ''
  );

  if request_role <> 'service_role' then
    raise insufficient_privilege using message = 'service_role is required';
  end if;

  if jsonb_typeof(p_rows) is distinct from 'array' then
    raise invalid_parameter_value using message = 'p_rows must be a JSON array';
  end if;

  insert into private.vendor_source_provenance (
    vendor_id,
    source_record_id,
    source_release,
    source_provider,
    source_resource,
    source_version,
    source_license,
    source_confidence,
    source_metadata,
    attribution_notice
  )
  select
    entry.vendor_id,
    entry.source_record_id,
    entry.source_release,
    entry.source_provider,
    entry.source_resource,
    entry.source_version,
    entry.source_license,
    entry.source_confidence,
    coalesce(entry.source_metadata, '[]'::jsonb),
    entry.attribution_notice
  from jsonb_to_recordset(p_rows) as entry(
    vendor_id uuid,
    source_record_id text,
    source_release text,
    source_provider text,
    source_resource text,
    source_version text,
    source_license text,
    source_confidence numeric,
    source_metadata jsonb,
    attribution_notice text
  )
  on conflict (vendor_id) do nothing;

  get diagnostics inserted_count = row_count;
  return inserted_count;
end;
$function$;

revoke all on function public.store_vendor_source_provenance(jsonb) from public, anon, authenticated;
grant execute on function public.store_vendor_source_provenance(jsonb) to service_role;

notify pgrst, 'reload schema';
