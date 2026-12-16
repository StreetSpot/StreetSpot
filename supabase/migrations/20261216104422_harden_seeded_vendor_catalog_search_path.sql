-- Harden the public seeded vendor catalog SECURITY DEFINER function.
-- All application objects in the function body are schema-qualified.
alter function public.get_public_seeded_vendor_catalog(text[])
  set search_path = pg_catalog, public;
