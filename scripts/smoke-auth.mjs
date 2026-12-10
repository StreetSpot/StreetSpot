import assert from "node:assert/strict"

const base = (process.env.STREETSPOT_SMOKE_BASE_URL || "http://localhost:3100").replace(/\/$/, "")
const password = process.env.STREETSPOT_AGENT_ACCESS_PASSWORD
if (!password || password.length < 24) {
  throw new Error("Set STREETSPOT_AGENT_ACCESS_PASSWORD to the configured server password before running this test.")
}

const results = []
function check(name, condition) {
  assert.ok(condition, name)
  results.push(name)
}

for (const path of ["/agents", "/agents/advertising-search-analyst"]) {
  const page = await fetch(`${base}${path}`, { redirect: "manual" })
  check(`Unauthenticated ${path} redirects to operator sign-in`, page.status >= 300 && page.status < 400 && (page.headers.get("location") || "").includes("/agents/login"))
}
const hostPage = await fetch(`${base}/host/invitations`, { redirect: "manual" })
const hostLocation = hostPage.headers.get("location") || ""
check("Private Host Studio redirects to sign-in with a safe return path", hostPage.status >= 300 && hostPage.status < 400 && hostLocation.includes("/account") && decodeURIComponent(hostLocation).includes("/host/invitations"))

const vendorStudioPage = await fetch(`${base}/vendor-studio`, { redirect: "manual" })
check("Unauthenticated /vendor-studio redirects to account sign-in", vendorStudioPage.status >= 300 && vendorStudioPage.status < 400 && (vendorStudioPage.headers.get("location") || "").includes("/account"))

const hostSignInPage = await fetch(`${base}/account?reason=host-private-event&next=%2Fhost%2Finvitations`, { redirect: "manual" })
const hostSignInHtml = await hostSignInPage.text()
check("Private-event sign-in page explains the requirement and return flow", hostSignInPage.status === 200 && hostSignInHtml.includes("Trying to host a private event?") && hostSignInHtml.includes("Private Host Studio"))

const apiUnauth = await fetch(`${base}/api/agents/advertising-search-analyst`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ business: "StreetSpot" }),
})
check("Unauthenticated agent API is rejected", apiUnauth.status === 401)

const authMe = await fetch(`${base}/api/auth/me`, { cache: "no-store" })
check("Account endpoint rejects missing sessions", authMe.status === 401)

const invalidSignIn = await fetch(`${base}/api/auth/sign-in`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "not-an-email", password: "" }),
})
check("Sign-in validates input before contacting Auth", invalidSignIn.status === 400)

const invalidSignUp = await fetch(`${base}/api/auth/sign-up`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "not-an-email", password: "short" }),
})
check("Sign-up validates input before contacting Auth", invalidSignUp.status === 400)

const vendorPublishUnauth = await fetch(`${base}/api/vendors`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Unauthorized Test Vendor", lat: 35, lng: -80, closingTime: "22:00" }),
})
check("Vendor publishing requires a signed-in account", vendorPublishUnauth.status === 401)

const spotCreateUnauth = await fetch(`${base}/api/spots`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "Unauthorized Test Spot", type: "other", lat: 35, lng: -80 }),
})
check("Community spot publishing requires a signed-in account", spotCreateUnauth.status === 401)

const badLogin = await fetch(`${base}/api/agents/auth`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password: "incorrect-password-value" }),
})
check("Incorrect password is rejected", badLogin.status === 401)

const login = await fetch(`${base}/api/agents/auth`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ password }),
})
if (login.status !== 200) {
  throw new Error(`Correct password login returned HTTP ${login.status}: ${await login.text()}`)
}
check("Correct password creates a session", login.headers.get("set-cookie")?.includes("streetspot_agent_access="))
const cookie = login.headers.get("set-cookie")?.split(";")[0]
assert.ok(cookie, "Expected an agent session cookie")

const privatePage = await fetch(`${base}/agents`, { headers: { Cookie: cookie }, redirect: "manual" })
check("Authenticated operator can open agent console", privatePage.status === 200)

const integrationStatus = await fetch(`${base}/api/agents/store-management/status`, { headers: { Cookie: cookie }, cache: "no-store" })
const integrationReport = await integrationStatus.json()
check("Store agent reports billing and publishing integration readiness without exposing secrets", integrationStatus.status === 200 && integrationReport.ok === true && typeof integrationReport.integrations?.stripeWebhook === "boolean" && typeof integrationReport.integrations?.testCheckout === "boolean" && !JSON.stringify(integrationReport).includes("sk_live_") && !JSON.stringify(integrationReport).includes("sk_test_"))

const analyst = await fetch(`${base}/api/agents/advertising-search-analyst`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: cookie },
  body: JSON.stringify({ business: "StreetSpot", audience: "all", goal: "paid-conversions" }),
})
const analystReport = await analyst.json()
check("Authenticated analyst API returns a paid-conversion campaign draft", analyst.status === 200 && Array.isArray(analystReport.keywordIdeas) && analystReport.keywordIdeas.length > 0 && analystReport.recommendedLandingPage?.primaryCallToAction === "View vendor and event-hosting plans" && analystReport.mode === "fallback")

const logout = await fetch(`${base}/api/agents/auth`, { method: "DELETE", headers: { Cookie: cookie } })
check("Logout clears the session cookie", logout.status === 200 && logout.headers.get("set-cookie")?.includes("Max-Age=0"))

console.log(`PASS ${results.length} access-control smoke tests`)
for (const result of results) console.log(`- ${result}`)
