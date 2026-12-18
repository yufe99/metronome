// Accounts + Waffo subscription checkout.
//
// Adapted from the Video to Audio backend (Google OAuth + HMAC session,
// Waffo dual-mode test/prod with owner-only test checkout, verified
// webhook, reconcile, capped pro_until, pay/status), with storage in the
// site's D1 database instead of KV:
//
//   users            account + entitlement record (plan/pro_until/waffo_*)
//   waffo_kv         Waffo store setup record per mode
//   waffo_orders     pending/credited checkout orders
//   waffo_dedup      webhook idempotency markers
//   saved_practices  per-account saved setups (Practice/Studio entitlement)
//
// Sealed until the owner runs /api/waffo/admin-setup in each mode: with no
// Google credentials bound, sign-in answers sign_in_ready=false; with no
// Waffo key/setup, checkout answers store_not_ready and the pricing cards
// say payments are being activated. Nothing pretends to work.

const PRICING_PATH = "/pricing/";
const WAFFO_OWNER = "yufe99@gmail.com";

// Pricing contract: Free metronome, Practice $3.99/mo or $39.99/yr,
// Studio $5.99/mo or $59.99/yr. Yearly carries larger allowances than
// monthly (saved practices / recordings), not only a lower unit price.
export const PLAN_LIMITS = {
  free: { saved_practices: 0, recordings_per_month: 0, library_mb: 0 },
  practice: { saved_practices: 20, recordings_per_month: 0, library_mb: 0 },
  "practice-annual": { saved_practices: 50, recordings_per_month: 0, library_mb: 0 },
  studio: { saved_practices: 200, recordings_per_month: 60, library_mb: 2048 },
  "studio-annual": { saved_practices: 500, recordings_per_month: 120, library_mb: 5120 },
};
const WAFFO_PRODUCTS = {
  practice: { name: "Metronome Practice — monthly", amount: "3.99", billingPeriod: "monthly", days: 31 },
  "practice-annual": { name: "Metronome Practice — yearly", amount: "39.99", billingPeriod: "yearly", days: 366 },
  studio: { name: "Metronome Studio — monthly", amount: "5.99", billingPeriod: "monthly", days: 31 },
  "studio-annual": { name: "Metronome Studio — yearly", amount: "59.99", billingPeriod: "yearly", days: 366 },
};
const WAFFO_WEBHOOK_EVENTS = ["order.completed", "subscription.activated", "subscription.payment_succeeded", "subscription.renewed", "subscription.recovered", "subscription.plan_changed", "subscription.canceling", "subscription.canceled", "subscription.past_due", "refund.succeeded"];

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}
const wantsBrowser = (request) => (request.headers.get("accept") ?? "").includes("text/html");

// --- D1 helpers -------------------------------------------------------------
async function kvGet(db, key) {
  const row = await db.prepare("SELECT v FROM waffo_kv WHERE k = ?").bind(key).first();
  if (!row) return null;
  try { return JSON.parse(row.v); } catch { return null; }
}
async function kvPut(db, key, value) {
  await db.prepare("INSERT INTO waffo_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v")
    .bind(key, JSON.stringify(value)).run();
}
async function loadUser(db, email) {
  const row = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email.toLowerCase()).first();
  return row ?? { email: email.toLowerCase(), plan: "free", pro_until: null };
}
async function saveUser(db, user) {
  await db.prepare(
    `INSERT INTO users (email, name, picture, plan, pro_until, waffo_plan, billing_period, pro_source, pro_environment, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET name=excluded.name, picture=excluded.picture, plan=excluded.plan,
       pro_until=excluded.pro_until, waffo_plan=excluded.waffo_plan, billing_period=excluded.billing_period,
       pro_source=excluded.pro_source, pro_environment=excluded.pro_environment, updated_at=excluded.updated_at`,
  ).bind(
    user.email.toLowerCase(), user.name ?? null, user.picture ?? null, user.plan ?? "free",
    user.pro_until ?? null, user.waffo_plan ?? null, user.billing_period ?? null,
    user.pro_source ?? null, user.pro_environment ?? null,
    user.created_at ?? new Date().toISOString(), new Date().toISOString(),
  ).run();
}

// --- Auth -------------------------------------------------------------------
const SESSION_COOKIE = "metronome_session";
const HINT_COOKIE = "shipsite_session_hint";
const STATE_COOKIE = "metronome_oauth_state";

export const googleConnected = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SESSION_SECRET);

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlJson = (obj) => b64url(new TextEncoder().encode(JSON.stringify(obj)));
function unb64url(str) {
  const pad = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}
async function hmac(env, data) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}
async function makeSession(env, email) {
  const payload = b64urlJson({ email, exp: Date.now() + 30 * 24 * 3600 * 1000 });
  return `${payload}.${await hmac(env, payload)}`;
}
export async function readSession(request, env) {
  return (await readSessionDiag(request, env)).session;
}
// Same check with a machine-readable failure reason, surfaced by
// /api/auth/me so a "still signed out" report is diagnosable from the
// response instead of guesswork (2026-12-15 login hunt).
export async function readSessionDiag(request, env) {
  if (!env.SESSION_SECRET) return { session: null, reason: "no_session_secret" };
  const cookie = request.headers.get("cookie") ?? "";
  let token = null;
  for (const part of cookie.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === SESSION_COOKIE && v.join("=")) token = decodeURIComponent(v.join("="));
  }
  if (!token) return { session: null, reason: "no_cookie" };
  if (!token.includes(".")) return { session: null, reason: "bad_token" };
  const [payload, sig] = token.split(".");
  if ((await hmac(env, payload)) !== sig) return { session: null, reason: "bad_signature" };
  try {
    const data = JSON.parse(new TextDecoder().decode(unb64url(payload)));
    if (!data.email) return { session: null, reason: "bad_payload" };
    if (data.exp < Date.now()) return { session: null, reason: "expired" };
    return { session: data, reason: null };
  } catch { return { session: null, reason: "bad_payload" }; }
}
// www and apex both serve the site, so host-only cookies made a login on
// one host invisible on the other (2026-12-15: callback succeeded, user row
// written, header still showed Sign in). Scope auth cookies to the parent
// domain so the session survives either host.
const cookieDomain = (url) => {
  const host = url?.hostname?.toLowerCase() ?? "";
  return host === "metronomeonline.biz" || host.endsWith(".metronomeonline.biz") ? "; Domain=.metronomeonline.biz" : "";
};
const sessionCookies = (token, url) => [
  `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/${cookieDomain(url)}; HttpOnly; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}`,
  `${HINT_COOKIE}=1; Path=/${cookieDomain(url)}; Secure; SameSite=Lax; Max-Age=${30 * 24 * 3600}`,
];
const clearCookies = (url) => [
  `${SESSION_COOKIE}=; Path=/${cookieDomain(url)}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
  `${HINT_COOKIE}=; Path=/${cookieDomain(url)}; Secure; SameSite=Lax; Max-Age=0`,
  // also clear any legacy host-only cookies
  `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
  `${HINT_COOKIE}=; Path=/; Secure; SameSite=Lax; Max-Age=0`,
];
const safeReturnTo = (value) => (typeof value === "string" && value.startsWith("/") && !value.startsWith("//") ? value : "/");

// Entitlement tier: "free" | one of the WAFFO_PRODUCTS keys. A Pro granted
// by a Waffo TEST payment reads as free once WAFFO_ENVIRONMENT=prod.
export function tierOf(user, env) {
  if (!user || user.plan !== "pro") return "free";
  const testGranted = user.pro_source === "test" || user.pro_environment === "test";
  if (testGranted && env && String(env.WAFFO_ENVIRONMENT || "test").trim().toLowerCase() === "prod") return "free";
  if (user.pro_until && user.pro_until <= Date.now()) return "free";
  return WAFFO_PRODUCTS[user.waffo_plan] ? user.waffo_plan : "practice";
}
export const limitsOf = (tier) => PLAN_LIMITS[tier] ?? PLAN_LIMITS.free;

// Prod D1's recordings table predates owner_email (schema.mjs declares it,
// the live table never got the column), so usageOf threw "no such column"
// and /api/auth/me 500'd for every signed-in user — login succeeded, the
// header still showed Sign in (2026-12-15). Add the column lazily, once
// per isolate, like api.mjs does for the recordings routes.
let ownerColumnReady = null;
function ensureOwnerColumn(db) {
  ownerColumnReady ??= db.prepare("ALTER TABLE recordings ADD COLUMN owner_email TEXT").run().catch(() => {});
  return ownerColumnReady;
}

async function usageOf(db, email, tier) {
  await ensureOwnerColumn(db);
  const month = new Date().toISOString().slice(0, 7);
  // Usage counts must never break /api/auth/me: recordings.owner_email is
  // added lazily by backend/api.mjs, so before that runs this query throws
  // and the header showed Sign in despite a valid session (2026-12-15).
  const count = async (sql, ...args) => { try { return await db.prepare(sql).bind(...args).first(); } catch { return null; } };
  const saved = await count("SELECT COUNT(*) AS n FROM saved_practices WHERE email = ?", email);
  const recs = await count("SELECT COUNT(*) AS n FROM recordings WHERE owner_email = ? AND substr(created_at, 1, 7) = ?", email, month);
  const limits = limitsOf(tier);
  return {
    saved_practices_used: Number(saved?.n ?? 0),
    saved_practices_limit: limits.saved_practices,
    recordings_used: Number(recs?.n ?? 0),
    recordings_limit: limits.recordings_per_month,
    library_mb: limits.library_mb,
    month,
  };
}

async function authMe(request, env, db) {
  const { session, reason } = await readSessionDiag(request, env);
  if (!session) {
    // Signed-out is a normal state, not an error: the client must not log a
    // console error for every anonymous visitor. Keep the diag reason so a
    // "still signed out" report stays diagnosable from the response.
    return json({ authenticated: false, user: null, signedIn: false, reason, sign_in_ready: googleConnected(env) });
  }
  const user = await loadUser(db, session.email);
  const tier = tierOf(user, env);
  // Usage is decoration on the account panel; a usage query failure must
  // never turn a valid session into "signed out" again.
  let usage = null, usageError = null;
  try { usage = await usageOf(db, user.email, tier); }
  catch (error) { usageError = String(error?.message ?? error); console.error("auth_me_usage_failed", usageError); }
  const proUntil = tier !== "free" ? (user.pro_until ?? null) : null;
  return json({
    authenticated: true,
    user: {
      email: user.email, name: user.name ?? null, picture: user.picture ?? null,
      plan: tier === "free" ? "free" : "pro", tier,
      billing_period: tier === "free" ? null : (tier.endsWith("-annual") ? "yearly" : "monthly"),
      pro_until: proUntil,
      pro_until_iso: proUntil ? new Date(proUntil).toISOString() : null,
      limits: limitsOf(tier), usage,
    },
    signedIn: true,
    email: user.email, name: user.name ?? null, picture: user.picture ?? null,
    plan: tier === "free" ? "free" : "pro", tier,
    billing_period: tier === "free" ? null : (tier.endsWith("-annual") ? "yearly" : "monthly"),
    pro_until: proUntil,
    pro_until_iso: proUntil ? new Date(proUntil).toISOString() : null,
    limits: limitsOf(tier), usage, ...(usageError ? { usage_error: usageError } : {}),
  });
}

async function googleStart(request, env, url) {
  if (!googleConnected(env)) {
    if (wantsBrowser(request)) return Response.redirect(new URL("/?sign_in=google_auth_not_configured", request.url).toString(), 302);
    return json({ error: "google_auth_not_configured", sign_in_ready: false }, 409);
  }
  const state = crypto.randomUUID();
  const returnTo = safeReturnTo(url.searchParams.get("returnTo") || "/");
  const google = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  google.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  google.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
  google.searchParams.set("response_type", "code");
  google.searchParams.set("scope", "openid email profile");
  google.searchParams.set("prompt", "select_account");
  google.searchParams.set("state", state);
  const headers = new Headers({ location: google.toString() });
  headers.append("set-cookie", `${STATE_COOKIE}=${encodeURIComponent(b64urlJson({ state, returnTo }))}; Path=/${cookieDomain(url)}; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
  return new Response(null, { status: 302, headers });
}

async function googleCallback(request, env, url, db) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  let expected = null, returnTo = "/";
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === STATE_COOKIE && v.join("=")) {
      try { const d = JSON.parse(new TextDecoder().decode(unb64url(decodeURIComponent(v.join("="))))); expected = d.state; returnTo = d.returnTo || "/"; } catch { /* invalid */ }
    }
  }
  // Browser failures land back on the page with ?auth_error=<reason> so the
  // failure is visible in the URL (and wrangler tail), not a bare JSON page
  // or a silent signed-out header.
  const fail = (reason, status = 400, extra = {}) => {
    console.error("google_callback_failed", reason, JSON.stringify(extra));
    if (wantsBrowser(request)) {
      const back = new URL(safeReturnTo(returnTo), url.origin);
      back.searchParams.set("auth_error", reason);
      return Response.redirect(back.toString(), 302);
    }
    return json({ error: reason, ...extra }, status);
  };
  const googleError = url.searchParams.get("error");
  if (googleError) return fail(`google_${googleError}`);
  if (!code || !state || state !== expected) {
    return fail("oauth_state_invalid", 400, { has_code: Boolean(code), has_state: Boolean(state), has_expected: Boolean(expected) });
  }
  if (!googleConnected(env)) return fail("google_auth_not_configured", 400, { sign_in_ready: false });
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`, grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) {
    const detail = await tokenRes.json().catch(() => ({}));
    return fail("google_token_exchange_failed", 502, { google_error: detail.error || null });
  }
  const tokens = await tokenRes.json();
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokens.access_token}` },
  });
  if (!infoRes.ok) return fail("google_userinfo_failed", 502, { status: infoRes.status });
  const info = await infoRes.json();
  if (!info.email || info.email_verified === false) return fail("google_email_unverified", 403);
  const existing = await loadUser(db, info.email);
  const user = {
    ...existing,
    email: info.email.toLowerCase(),
    name: info.name ?? existing.name ?? null,
    picture: info.picture ?? existing.picture ?? null,
    created_at: existing.created_at ?? new Date().toISOString(),
  };
  try { await saveUser(db, user); }
  catch (error) { return fail("user_save_failed", 500, { detail: String(error?.message ?? error) }); }
  console.log("google_callback_ok", user.email, "returnTo", returnTo);
  const headers = new Headers({ location: new URL(safeReturnTo(returnTo), url.origin).toString() });
  for (const c of sessionCookies(await makeSession(env, user.email), url)) headers.append("set-cookie", c);
  headers.append("set-cookie", `${STATE_COOKIE}=; Path=/${cookieDomain(url)}; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
  return new Response(null, { status: 302, headers });
}

// --- Waffo ------------------------------------------------------------------
// Dual mode via WAFFO_ENVIRONMENT=test|prod (default test):
//   test: WAFFO_TEST_PRIVATE_KEY + WAFFO_TEST_STORE_ID, setup waffo:setup-test,
//         test webhook; test checkout/webhook credit ONLY the owner.
//   prod: WAFFO_PRIVATE_KEY + WAFFO_STORE_ID, setup waffo:setup-live.
function waffoMode(env) {
  const test = String(env.WAFFO_ENVIRONMENT || "test").trim().toLowerCase() !== "prod";
  return {
    test, environment: test ? "test" : "prod",
    // Test mode falls back to the prod-named vars: the dashboard paste flow
    // filled WAFFO_PRIVATE_KEY/WAFFO_STORE_ID with the test key/store.
    // Replace both with prod values before switching WAFFO_ENVIRONMENT=prod.
    privateKey: test ? (env.WAFFO_TEST_PRIVATE_KEY || env.WAFFO_PRIVATE_KEY) : env.WAFFO_PRIVATE_KEY,
    privateKeyName: test ? "WAFFO_TEST_PRIVATE_KEY" : "WAFFO_PRIVATE_KEY",
    storeId: test ? (env.WAFFO_TEST_STORE_ID || env.WAFFO_STORE_ID) : env.WAFFO_STORE_ID,
    storeIdName: test ? "WAFFO_TEST_STORE_ID" : "WAFFO_STORE_ID",
    setupKey: test ? "waffo:setup-test" : "waffo:setup-live",
  };
}
// Waffo's currentPeriodEnd is not trustworthy as an expiry, so cap it:
// monthly at most base+31d, yearly at most base+366d.
function cappedProUntil(planKey, periodEnd, user, creditEnv, extend) {
  const now = Date.now();
  const testGranted = user?.pro_source === "test" || user?.pro_environment === "test";
  const existing = testGranted && creditEnv === "prod" ? 0 : (user?.pro_until || 0);
  const base = extend ? Math.max(now, existing) : now;
  const cap = base + WAFFO_PRODUCTS[planKey].days * 24 * 3600 * 1000;
  const candidate = Number.isFinite(periodEnd) && periodEnd > now ? periodEnd : cap;
  return Math.min(Math.max(candidate, Math.min(existing, cap)), cap);
}
const waffoConfigured = (env) => Boolean(env.WAFFO_MERCHANT_ID && String(waffoMode(env).privateKey || "").trim());
async function waffoReady(env, db) {
  if (!waffoConfigured(env)) return null;
  const setup = await kvGet(db, waffoMode(env).setupKey).catch(() => null);
  return setup?.ready && Object.keys(WAFFO_PRODUCTS).every((k) => setup.products?.[k]) ? setup : null;
}
function waffoKeyBytes(raw) {
  const s = String(raw || "").replace(/-----BEGIN [^-]+-----/g, "").replace(/-----END [^-]+-----/g, "").replace(/\s+/g, "");
  const bin = atob(s); return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
async function waffoPost(env, path, bodyObj) {
  const bodyStr = JSON.stringify(bodyObj);
  const ts = Math.floor(Date.now() / 1000).toString();
  const hash = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(bodyStr))).replace(/-/g, "+").replace(/_/g, "/");
  const hashB64 = hash + "=".repeat((4 - (hash.length % 4)) % 4);
  const key = await crypto.subtle.importKey("pkcs8", waffoKeyBytes(waffoMode(env).privateKey), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`POST\n${path}\n${ts}\n${hashB64}`));
  const res = await fetch(`https://api.waffo.ai${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json", "X-Merchant-Id": env.WAFFO_MERCHANT_ID,
      "X-Timestamp": ts, "X-Signature": btoa(String.fromCharCode(...new Uint8Array(sig))),
    },
    body: bodyStr, signal: AbortSignal.timeout(20000),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const unwrap = (e) => (e && typeof e === "object" ? (e.data && typeof e.data === "object" ? e.data : e) : null);

async function waffoAdminSetup(request, env, url, db) {
  const session = await readSession(request, env);
  if (!session) return json({ error: "not_signed_in" }, 401);
  if (session.email.toLowerCase() !== WAFFO_OWNER) return json({ error: "forbidden" }, 403);
  const mode = waffoMode(env);
  const siteOrigin = url.origin;
  const successUrl = `${siteOrigin}/pricing/?waffo_success=1`;
  const webhookUrl = `${siteOrigin}/api/waffo/webhook`;
  if (!waffoConfigured(env)) return json({ ok: false, error: "waffo_not_configured", environment: mode.environment, hint: `Set ${mode.privateKeyName} secret (${mode.environment} key) on the Worker first.` }, 503);
  const existing = (await kvGet(db, mode.setupKey).catch(() => null)) || {};
  const storeId = url.searchParams.get("storeId") || mode.storeId || existing.store_id || null;
  if (!storeId) return json({ ok: false, error: "store_id_required", environment: mode.environment, hint: `Set ${mode.storeIdName} var, or visit /api/waffo/admin-setup?storeId=STO_xxx signed in as owner.` }, 503);
  const products = { ...(existing.products || {}) };
  const createdNow = [];
  for (const [planKey, plan] of Object.entries(WAFFO_PRODUCTS)) {
    if (products[planKey]) continue;
    const created = await waffoPost(env, "/v1/actions/subscription-product/create-product", {
      storeId, name: mode.test ? `${plan.name} (test)` : plan.name, billingPeriod: plan.billingPeriod,
      prices: { USD: { amount: plan.amount, taxCategory: "saas" } },
      successUrl,
    });
    const d = unwrap(created.data); const product = (d && (d.product || d)) || {};
    if (created.status >= 300 || !product.id) return json({ ok: false, step: `create_${planKey}`, http_status: created.status, response: created.data }, 502);
    const pub = await waffoPost(env, "/v1/actions/subscription-product/publish-product", { id: product.id });
    if (pub.status >= 300) products[planKey + "_publish_warning"] = pub.status;
    products[planKey] = product.id; createdNow.push(planKey);
  }
  let webhookRegistered = Boolean(existing.webhook_registered && existing.store_id === storeId && existing.webhook_events_v === 2);
  if (!webhookRegistered) {
    const hook = await waffoPost(env, "/v1/actions/store/add-webhook", {
      storeId, channel: "http", url: webhookUrl, events: WAFFO_WEBHOOK_EVENTS, testMode: mode.test,
    });
    if (hook.status >= 300) return json({ ok: false, step: "add_webhook", http_status: hook.status, response: hook.data }, 502);
    webhookRegistered = true;
  }
  const setup = {
    store_id: storeId, products,
    ready: Object.keys(WAFFO_PRODUCTS).every((k) => products[k]),
    webhook_url: webhookUrl, webhook_registered: webhookRegistered,
    webhook_events_v: 2, webhook_events: WAFFO_WEBHOOK_EVENTS,
    environment: mode.environment, test_mode: mode.test, at: new Date().toISOString(),
  };
  await kvPut(db, mode.setupKey, setup);
  return json({ ok: true, environment: mode.environment, test_mode: mode.test, created_now: createdNow, setup });
}

async function waffoCheckout(request, env, db) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const session = await readSession(request, env);
  if (!session) return json({ error: "auth_required", sign_in: `/api/auth/google/start?returnTo=${PRICING_PATH}` }, 401);
  let body = {}; try { body = await request.json(); } catch { /* default */ }
  const planKey = body.plan || "practice";
  if (!WAFFO_PRODUCTS[planKey]) return json({ error: "unknown_plan" }, 400);
  const mode = waffoMode(env);
  if (mode.test && session.email.toLowerCase() !== WAFFO_OWNER) return json({ error: "test_mode_owner_only", environment: "test" }, 403);
  const setup = await waffoReady(env, db);
  if (!setup) return json({ error: "store_not_ready", environment: mode.environment }, 503);
  const orderId = `ord_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`;
  await db.prepare("INSERT INTO waffo_orders (id, email, plan, amount, status, environment, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)")
    .bind(orderId, session.email.toLowerCase(), planKey, WAFFO_PRODUCTS[planKey].amount, mode.environment, new Date().toISOString()).run();
  const sess = await waffoPost(env, "/v1/actions/checkout/create-session", {
    productId: setup.products[planKey], currency: "USD", buyerEmail: session.email.toLowerCase(),
    orderMerchantExternalId: orderId,
    metadata: { plan: planKey, email: session.email.toLowerCase(), environment: mode.environment },
  });
  const d = unwrap(sess.data);
  const checkoutUrl = d && (d.checkoutUrl || (d.session && d.session.checkoutUrl));
  if (sess.status >= 300 || !checkoutUrl) return json({ error: "checkout_failed", http_status: sess.status, response: sess.data }, 502);
  return json({ checkout_url: checkoutUrl, order_id: orderId, plan: planKey, environment: mode.environment, test_mode: mode.test });
}

// Waffo platform public keys (from official SDK; test then production).
const WAFFO_WEBHOOK_KEYS = [
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxnmRY6yMMA3lVqmAU6ZGb1sjL/+r/z6E+ZjkXaDAKiqOhk9rpazni0bNsGXwmftTPk9jy2wn+j6JHODD/WH/SCnSfvKkLIjy4Hk7BuCgB174C0ydan7J+KgXLkOwgCAxxB68t2tezldwo74ZpXgnF49opzMvQ9prEwIAWOE+kV9iK6gx/AckSMtHIHpUesoPDkldpmFHlB2qpf1vsFTZ5kD6DmGl+2GIVK01aChy2lk8pLv0yUMu18v44sLkO5M44TkGPJD9qG09wrvVG2wpOTVCn1n5pP8P+HRLcgzbUB3OlZVfdFurn6EZwtyL4ZD9kdkQ4EZE/9inKcp3c1h4xwIDAQAB",
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAz+xApdTIb4ua+DgZKQ54iBsD82ybyhGCLRETONW4Jgbb3A8DUM1LqBk6r/CmTOCHqLalTQHNigvP3R5zkDNXiRJz6gA4MJ/+8K0+mnEE2RISQzN+Qu65TNd6svb+INm/kMaftY4uIXr6y6kchtTJdwnQhcKdAL2v7h7IFnkVelQsKxDdb2PqX8xX/qwd01iXvMcpCCaXovUwZsxH2QN5ZKBTseJivbhUeyJCco4fdUyxOMHe2ybCVhyvim2uxAl1nkvL5L8RCWMCAV55LLo09OhmLahz/DYNu13YLVP6dvIT09ZFBYU6Owj1NxdinTynlJCFS9VYwBgmftosSE1UdwIDAQAB",
];
async function verifyWaffoWebhook(raw, header) {
  if (!header) return null;
  let t = "", v1 = "";
  for (const pair of header.split(",")) {
    const i = pair.indexOf("="); if (i < 0) continue;
    const k = pair.slice(0, i).trim(), v = pair.slice(i + 1).trim();
    if (k === "t") t = v; else if (k === "v1") v1 = v;
  }
  if (!t || !v1) return null;
  const ts = Number(t);
  if (!Number.isNaN(ts) && Math.abs(Date.now() - ts) > 5 * 60 * 1000) return null;
  let sig; try { sig = waffoKeyBytes(v1); } catch { return null; }
  for (let i = 0; i < WAFFO_WEBHOOK_KEYS.length; i++) {
    try {
      const key = await crypto.subtle.importKey("spki", waffoKeyBytes(WAFFO_WEBHOOK_KEYS[i]), { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
      if (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, sig, new TextEncoder().encode(`${t}.${raw}`))) return i === 0 ? "test" : "prod";
    } catch { /* next key */ }
  }
  return null;
}

async function creditUser(db, email, planKey, hookEnv, periodEnd, extend) {
  const user = await loadUser(db, email);
  if (!user.created_at) user.created_at = new Date().toISOString();
  if (hookEnv === "test" && user.pro_environment === "prod" && user.plan === "pro") return null;
  user.plan = "pro";
  user.pro_until = cappedProUntil(planKey, periodEnd, user, hookEnv, extend);
  user.waffo_plan = planKey;
  user.billing_period = WAFFO_PRODUCTS[planKey].billingPeriod;
  user.pro_source = hookEnv === "test" ? "test" : "waffo";
  user.pro_environment = hookEnv;
  await saveUser(db, user);
  return user;
}

async function waffoWebhook(request, env, db) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const raw = await request.text();
  const hookEnv = await verifyWaffoWebhook(raw, request.headers.get("X-Waffo-Signature"));
  if (!hookEnv) return new Response("invalid signature", { status: 401 });
  let evt; try { evt = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }
  const type = evt.eventType || request.headers.get("X-Waffo-Event") || evt.type || "";
  const done = (result, extra = {}) => json({ received: true, result, ...extra });
  if (!["order.completed", "subscription.activated", "subscription.payment_succeeded", "subscription.renewed", "subscription.recovered", "subscription.plan_changed"].includes(type)) return done("ignored_type", { ignored: type });
  const d = (evt.data && typeof evt.data === "object") ? evt.data : {};
  const externalId = d.orderMerchantExternalId || d.merchantExternalId || (d.order && d.order.merchantExternalId) || evt.orderMerchantExternalId || null;
  const eventId = evt.id || d.orderId || externalId;
  if (eventId) {
    const dedupKey = `${hookEnv}-${eventId}`;
    const seen = await db.prepare("SELECT k FROM waffo_dedup WHERE k = ?").bind(dedupKey).first();
    if (seen) return done("duplicate");
    await db.prepare("INSERT OR IGNORE INTO waffo_dedup (k, at) VALUES (?, ?)").bind(dedupKey, new Date().toISOString()).run();
  }
  const order = externalId
    ? await db.prepare("SELECT * FROM waffo_orders WHERE id = ?").bind(externalId).first()
    : null;
  if (order?.status === "credited" && !["subscription.renewed", "subscription.recovered"].includes(type)) return done("already_credited");
  const meta = d.orderMetadata || d.metadata || {};
  const email = (order?.email || d.buyerEmail || meta.email || "").toLowerCase();
  const planKey = order?.plan || meta.plan || null;
  if (!email || !WAFFO_PRODUCTS[planKey]) return done("no_buyer_or_plan", { warning: "no_buyer_or_plan" });
  if (hookEnv === "test" && email !== WAFFO_OWNER) return done("ignored_test_non_owner", { environment: "test" });
  const periodEnd = Date.parse(d.currentPeriodEnd || d.current_period_end || (d.subscription && d.subscription.currentPeriodEnd) || "");
  const user = await creditUser(db, email, planKey, hookEnv, periodEnd, ["subscription.renewed", "subscription.recovered"].includes(type));
  if (!user) return done("ignored_test_over_prod", { environment: "test" });
  if (order) {
    await db.prepare("UPDATE waffo_orders SET status = 'credited', credited_at = ? WHERE id = ?")
      .bind(new Date().toISOString(), order.id).run();
  }
  return done("credited", { plan: planKey, pro_until: user.pro_until, environment: hookEnv, source: user.pro_source });
}

async function waffoReconcile(request, env, db) {
  const session = await readSession(request, env);
  if (!session) return json({ error: "auth_required" }, 401);
  const email = session.email.toLowerCase();
  const mode = waffoMode(env);
  if (mode.test && email !== WAFFO_OWNER) return json({ error: "test_mode_owner_only" }, 403);
  const setup = await waffoReady(env, db);
  if (!setup) return json({ ok: false, error: "store_not_ready", environment: mode.environment }, 503);
  const query = `query ($storeId: String!) { subscriptionOrders(storeId: $storeId) { id buyerEmail status billingPeriod currentPeriodStart currentPeriodEnd testMode createdAt subscriptionProduct { id name } } }`;
  const res = await waffoPost(env, "/v1/graphql", { query, variables: { storeId: setup.store_id } });
  const orders = res.data?.data?.subscriptionOrders || res.data?.subscriptionOrders || [];
  if (res.status >= 300 || !Array.isArray(orders)) return json({ ok: false, error: "waffo_query_failed", http_status: res.status, response: res.data }, 502);
  const byProduct = new Map(Object.entries(setup.products).filter(([k]) => WAFFO_PRODUCTS[k]).map(([k, v]) => [v, k]));
  const mine = orders.filter((o) => String(o.buyerEmail || "").toLowerCase() === email && byProduct.has(o.subscriptionProduct?.id) && Boolean(o.testMode) === mode.test);
  const paid = mine.filter((o) => !["canceled", "cancelled", "pending", "incomplete", "failed", "expired"].includes(String(o.status || "").toLowerCase()));
  if (!paid.length) return json({ ok: true, upgraded: false, found: mine.length, environment: mode.environment });
  paid.sort((a, b) => Date.parse(b.currentPeriodEnd || b.createdAt || 0) - Date.parse(a.currentPeriodEnd || a.createdAt || 0));
  const best = paid[0];
  const planKey = byProduct.get(best.subscriptionProduct?.id);
  const user = await creditUser(db, email, planKey, mode.environment, Date.parse(best.currentPeriodEnd || ""), false);
  if (!user) return json({ ok: true, upgraded: false, reason: "prod_record_kept", environment: mode.environment });
  return json({ ok: true, upgraded: true, plan: "pro", waffo_plan: planKey, pro_until: user.pro_until, environment: mode.environment, status: best.status });
}

async function payStatus(env, db) {
  const mode = waffoMode(env);
  const setup = await waffoReady(env, db);
  return json({
    keysBound: waffoConfigured(env),
    ready: Boolean(setup),
    sign_in_ready: googleConnected(env),
    environment: mode.environment,
    test_mode: mode.test,
    mode: setup ? (mode.test ? "test" : "live") : "setup",
    provider: "waffo",
    products: setup
      ? Object.entries(WAFFO_PRODUCTS).map(([plan, p]) => ({ plan, name: p.name, amount: p.amount, currency: "USD", billingPeriod: p.billingPeriod }))
      : [],
    limits: PLAN_LIMITS,
  });
}

// --- Saved practices (Practice/Studio entitlement) ---------------------------
async function savedPractices(request, env, db) {
  const session = await readSession(request, env);
  if (!session) return json({ error: "auth_required", sign_in: "/api/auth/google/start?returnTo=/pricing/" }, 401);
  const email = session.email.toLowerCase();
  const user = await loadUser(db, email);
  const tier = tierOf(user, env);
  const limits = limitsOf(tier);
  if (request.method === "GET") {
    const rows = await db.prepare("SELECT id, title, settings, created_at FROM saved_practices WHERE email = ? ORDER BY created_at DESC LIMIT 500").bind(email).all();
    return json({ ok: true, tier, limit: limits.saved_practices, practices: rows.results });
  }
  if (request.method === "POST") {
    if (limits.saved_practices <= 0) return json({ error: "plan_required", tier, hint: "Saved practices are a Practice and Studio feature. Practice is $3.99/month (20 saved) or $39.99/year (50 saved)." }, 403);
    const count = await db.prepare("SELECT COUNT(*) AS n FROM saved_practices WHERE email = ?").bind(email).first();
    if (Number(count?.n ?? 0) >= limits.saved_practices) return json({ error: "saved_limit_reached", tier, limit: limits.saved_practices }, 402);
    let body = {}; try { body = await request.json(); } catch { /* defaults */ }
    const id = crypto.randomUUID();
    await db.prepare("INSERT INTO saved_practices (id, email, title, settings, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, email, String(body.title ?? "Practice").slice(0, 120), JSON.stringify(body.settings ?? {}).slice(0, 4000), new Date().toISOString()).run();
    return json({ ok: true, id, tier, limit: limits.saved_practices }, 201);
  }
  if (request.method === "DELETE") {
    let body = {}; try { body = await request.json(); } catch { /* defaults */ }
    await db.prepare("DELETE FROM saved_practices WHERE id = ? AND email = ?").bind(String(body.id ?? ""), email).run();
    return json({ ok: true });
  }
  return json({ error: "method_not_allowed" }, 405);
}

// Returns a Response for account/payment routes, or null to fall through.
export async function handlePay(request, env, db, path, url) {
  const method = request.method.toUpperCase();
  if (path === "/api/auth/config") {
    return json({ sign_in_ready: googleConnected(env), google: googleConnected(env) ? { clientId: env.GOOGLE_CLIENT_ID } : null, limits: PLAN_LIMITS });
  }
  if (path === "/api/auth/google/start" || path === "/api/auth/google") return googleStart(request, env, url);
  if (path === "/api/auth/google/callback") return googleCallback(request, env, url, db);
  if (path === "/api/auth/me") {
    if (method !== "GET" && method !== "HEAD") return json({ error: "method_not_allowed" }, 405);
    return authMe(request, env, db);
  }
  if (path === "/api/auth/logout") {
    const headers = new Headers();
    for (const c of clearCookies(url)) headers.append("set-cookie", c);
    if (wantsBrowser(request) && request.headers.get("x-requested-with") !== "fetch") {
      headers.set("location", new URL("/", request.url).toString());
      return new Response(null, { status: 303, headers });
    }
    headers.set("content-type", "application/json; charset=utf-8");
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }
  if (path === "/api/pay/status") return payStatus(env, db);
  if (path === "/api/waffo/admin-setup") return waffoAdminSetup(request, env, url, db);
  if (path === "/api/waffo/checkout" || path === "/api/pay/checkout") return waffoCheckout(request, env, db);
  if (path === "/api/waffo/webhook" || path === "/api/pay/webhook") return waffoWebhook(request, env, db);
  if (path === "/api/pay/reconcile" || path === "/api/waffo/reconcile") return waffoReconcile(request, env, db);
  if (path === "/api/saved-practices") return savedPractices(request, env, db);
  return null;
}
