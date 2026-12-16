CREATE OR REPLACE FUNCTION public.get_vendor_source_attributions(p_vendor_ids uuid[])
RETURNS TABLE (
  vendor_id uuid,
  source_provider text,
  source_license text,
  attribution_notice text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, private
AS $function$
BEGIN
  IF p_vendor_ids IS NULL OR cardinality(p_vendor_ids) = 0 THEN
    RETURN;
  END IF;

  IF cardinality(p_vendor_ids) > 10000 THEN
    RAISE EXCEPTION 'Attribution lookup is limited to 10000 vendor IDs'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    provenance.vendor_id,
    provenance.source_provider,
    provenance.source_license,
    provenance.attribution_notice
  FROM private.vendor_source_provenance AS provenance
  JOIN public.vendors AS vendor
    ON vendor.id = provenance.vendor_id
  WHERE provenance.vendor_id = ANY (p_vendor_ids)
    AND vendor.seed_id LIKE 'seed-%'
  ORDER BY provenance.vendor_id;
END;
$function$;

COMMENT ON FUNCTION public.get_vendor_source_attributions(uuid[])
IS 'Returns only provider/license attribution notices for seeded vendors; source metadata remains private.';

REVOKE ALL ON FUNCTION public.get_vendor_source_attributions(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_vendor_source_attributions(uuid[]) TO service_role;

NOTIFY pgrst, 'reload schema';
