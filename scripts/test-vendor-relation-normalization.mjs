import assert from "node:assert/strict";
import { normalizeSupabaseRelation } from "../lib/normalize-supabase-relation.ts";

const one = { id: "vendor-1" };
const two = { id: "vendor-2" };
assert.deepEqual(normalizeSupabaseRelation(one), [one]);
assert.deepEqual(normalizeSupabaseRelation([one, two]), [one, two]);
assert.deepEqual(normalizeSupabaseRelation(null), []);
assert.deepEqual(normalizeSupabaseRelation(undefined), []);
assert.deepEqual(normalizeSupabaseRelation([]), []);
console.log("PASS PostgREST object, array, null, and empty relationship shapes");
