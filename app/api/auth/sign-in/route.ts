import { NextRequest, NextResponse } from "next/server"
import { getSupabaseConfig } from "@/lib/supabase-admin"
import { setSessionCookies, publicUser, type SupabaseSession } from "@/lib/supabase-auth"

export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null) as { email?: unknown; password?: unknown } | null
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
  const password = typeof body?.password === "string" ? body.password : ""
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 256) {
    return NextResponse.json({ ok: false, error: "Enter a valid email and password." }, { status: 400 })
  }

  try {
    const { url, apiKey } = getSupabaseConfig()
    const upstream = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    })
    if (!upstream.ok) {
      const authError = await upstream.json().catch(() => ({})) as {
        code?: unknown
        error_code?: unknown
      }
      const code = typeof authError.code === "string"
        ? authError.code
        : typeof authError.error_code === "string"
          ? authError.error_code
          : ""


      if (code === "email_not_confirmed") {
        return NextResponse.json({
          ok: false,
          error: "Your email address has not been verified yet. Open the StreetSpot confirmation email and select its verification link, then return here to sign in. Check your spam or junk folder if you cannot find it.",
        }, { status: 403, headers: { "Cache-Control": "no-store" } })
      }

      if (upstream.status === 429 || code === "over_request_rate_limit" || code === "too_many_requests") {
        return NextResponse.json({
          ok: false,
          error: "There have been too many sign-in attempts. Wait a few minutes, then try again.",
        }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } })
      }

      if (upstream.status >= 500) {
        return NextResponse.json({
          ok: false,
          error: "StreetSpot account services are temporarily unavailable. Wait a few minutes and try again. If the problem continues, contact support@streetspotapp.com.",
        }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } })
      }

      return NextResponse.json({
        ok: false,
        error: "We could not sign you in. Check your email address and password, and check Caps Lock. If you recently created your account, open the StreetSpot verification email first (check spam or junk), then try again. If you still need help, contact support@streetspotapp.com. Never email your password.",
      }, { status: 401, headers: { "Cache-Control": "no-store" } })
    }
    const session = await upstream.json() as SupabaseSession
    if (typeof session.access_token !== "string" || typeof session.refresh_token !== "string") {
      return NextResponse.json({
        ok: false,
        error: "We could not sign you in. Check your email address and password, and check Caps Lock. If you recently created your account, open the StreetSpot verification email first (check spam or junk), then try again. If you still need help, contact support@streetspotapp.com. Never email your password.",
      }, { status: 401, headers: { "Cache-Control": "no-store" } })
    }
    const response = NextResponse.json({ ok: true, user: publicUser(session) })
    setSessionCookies(response, session)
    return response
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Supabase server configuration")) {
      return NextResponse.json({ ok: false, error: "Account services are not configured." }, { status: 503 })
    }
    return NextResponse.json({ ok: false, error: "Account services are temporarily unavailable." }, { status: 503 })
  }
}
