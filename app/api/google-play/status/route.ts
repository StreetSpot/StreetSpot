import { NextResponse } from "next/server"
import { isGooglePlayCredentialsConfigured, isGooglePlayServiceAccountValid } from "@/lib/google-play-billing"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const configured = process.env.GOOGLE_PLAY_BILLING_ENABLED === "true"
    && isGooglePlayCredentialsConfigured()
    && Boolean(process.env.GOOGLE_PLAY_RTDN_AUDIENCE && process.env.GOOGLE_PLAY_RTDN_SERVICE_ACCOUNT_EMAIL)
    && Boolean((process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL) && process.env.SUPABASE_SERVICE_ROLE_KEY)
  const enabled = configured && await isGooglePlayServiceAccountValid()
  return NextResponse.json({
    enabled,
    packageName: process.env.GOOGLE_PLAY_PACKAGE_NAME || "com.plainjane.streetspot",
  }, { headers: { "Cache-Control": "no-store" } })
}
