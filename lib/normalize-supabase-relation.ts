/** Normalize PostgREST relationships, which can be either an object or an array. */
export function normalizeSupabaseRelation<T>(value: T | T[] | null | undefined): T[] {
  if (value == null) return []
  return Array.isArray(value) ? value : [value]
}
