// The site's own API. Every route the plan declares lives here; worker.mjs
// delegates /api/* to this module before the static asset layer answers, so a
// route that is declared but not implemented is a 404 on a real path, not a
// silent page that pretends to work.
//
// The Worker runs the free metronome entirely in the visitor's browser: there
// is no server-side audio work. The API exists for the things a browser
// cannot keep on its own - the contact form, the practice log, saved takes
// and the plan entitlements a checkout grants.

import plans from "../lib/metronome/plans.json";
import { SCHEMA_STATEMENTS } from "./schema.mjs";
import { handlePay, readSession, tierOf, limitsOf } from "./pay.mjs";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function htmlResponse(title, message, status = 200) {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="margin:0;background:#f3f4f1;color:#1b1c1a;font-family:system-ui,-apple-system,Segoe UI,sans-serif"><main style="max-width:70ch;margin:0 auto;padding:56px 24px"><h1 style="font-size:30px;line-height:1.15;margin:0 0 14px">${title}</h1><p style="font-size:17px;line-height:1.6;margin:0 0 12px">${message}</p><p style="font-size:16px;margin:0"><a href="/pricing/">Back to the plans</a> &middot; <a href="/contact/">Write to us</a></p></main></body></html>`;
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function resolveDb(env) {
  const database = env.DB ?? env.DATABASE ?? env.DB_MAIN ?? env.D1 ?? null;
  return database ? withSchema(database) : null;
}

// A database that has not had the site's migrations applied yet answers a
// statement with "no such table". The Worker then applies its schema once
// and retries that statement, so a new binding or a local run serves the
// route with the real data instead of a 500. A migrated database never
// reaches the retry.
function withSchema(database) {
  let schemaRun = null;
  const retry = async (call) => {
    try {
      return await call();
    } catch (error) {
      if (!/no such table/i.test(String(error?.message ?? error))) throw error;
      schemaRun ??= applySchema(database).catch((failure) => {
        schemaRun = null;
        throw failure;
      });
      await schemaRun;
      return await call();
    }
  };
  const wrap = (statement) => ({
    bind: (...values) => wrap(statement.bind(...values)),
    all: () => retry(() => statement.all()),
    first: (column) => retry(() => statement.first(column)),
    raw: () => retry(() => statement.raw()),
    run: () => retry(() => statement.run()),
  });
  return { prepare: (sql) => wrap(database.prepare(sql)) };
}

async function applySchema(database) {
  for (const statement of SCHEMA_STATEMENTS) {
    await database.prepare(statement).run();
  }
}

// One visitor's recent event stamps, for the events route's rate limit.
const eventHits = new Map();

// The plan list is read from the same JSON the pricing page reads, so the
// prices a buyer sees and the entitlements /api/pay/plan reports are one
// source. The shape of each entry is read defensively because the file holds
// both the monthly and the yearly view of every tier.
function tierList() {
  const raw = Array.isArray(plans) ? plans : plans.tiers ?? plans.plans ?? Object.entries(plans).map(([id, value]) => ({ id, ...value }));
  const list = Array.isArray(raw) ? raw : [];
  return list
    .filter((entry) => entry && typeof entry === "object")
    .map((entry) => ({
      id: String(entry.id ?? entry.tier ?? entry.sku ?? ""),
      name: String(entry.name ?? entry.title ?? entry.id ?? ""),
      price_usd: entry.price_usd ?? entry.price ?? entry.monthly_usd ?? entry.amount_usd ?? null,
      period: entry.period ?? entry.billing_period ?? entry.interval ?? "month",
      limits: entry.limits ?? null,
      entitlements: entry.entitlements ?? entry.includes ?? entry.features ?? [],
    }))
    .filter((tier) => tier.id !== "");
}

async function readJson(request) {
  try {
    const text = await request.text();
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return null;
  }
}

function pcmToWav(base64, sampleRate, channels) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeText = (offset, text) => {
    for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + bytes.length, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, bytes.length, true);
  const out = new Uint8Array(44 + bytes.length);
  out.set(new Uint8Array(header), 0);
  out.set(bytes, 44);
  return out;
}

let ownerColumnReady = null;
function ensureOwnerColumn(db) {
  ownerColumnReady ??= db.prepare("ALTER TABLE recordings ADD COLUMN owner_email TEXT").run().catch(() => {});
  return ownerColumnReady;
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (!path.startsWith("/api/")) return null;
  const method = request.method.toUpperCase();
  const db = resolveDb(env);

  try {
    if (path === "/api/pay/plan" && method === "GET") {
      return jsonResponse({ currency: "USD", plans: tierList() });
    }

    const payResponse = await handlePay(request, env, db, path, url);
    if (payResponse) return payResponse;

    if (path === "/api/pay/return" && method === "GET") {
      return Response.redirect(new URL("/pricing/?checkout=returned", url.origin), 302);
    }

    if (path === "/api/pay/portal" && method === "GET") {
      const session = await readSession(request, env);
      if (!session) return Response.redirect(new URL("/api/auth/google/start?returnTo=/pricing/", url.origin), 302);
      const user = await db.prepare("SELECT * FROM users WHERE email = ?").bind(session.email.toLowerCase()).first();
      const tier = tierOf(user, env);
      const until = tier !== "free" && user?.pro_until ? new Date(user.pro_until).toISOString().slice(0, 10) : null;
      return htmlResponse(
        "Your plan",
        tier === "free"
          ? "You are on the Free plan. Practice is $3.99 a month or $39.99 a year; Studio is $5.99 a month or $59.99 a year."
          : `You are on the ${tier} plan${until ? ` until ${until}` : ""}. To cancel, write to hello@metronomeonline.biz and the renewal stops; the plan stays until the paid period ends.`,
      );
    }

    if (path === "/api/contact" && method === "POST") {
      const body = await readJson(request);
      if (!body) return jsonResponse({ error: "invalid_json" }, 400);
      const email = String(body.email ?? "").trim();
      const message = String(body.message ?? "").trim();
      if (!email || !message) return jsonResponse({ error: "missing_fields" }, 400);
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      const msgId = "msg_" + Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
      const pagePath = new URL(request.url).pathname;
      const payload = JSON.stringify({ email, message });
      await db.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)").bind(
        msgId,
        pagePath,
        payload,
        new Date().toISOString(),
      ).run();
      return jsonResponse({ ok: true });
    }

    if (path === "/api/subscribe" && method === "POST") {
      // Email capture (home page, under the tool): stored in the site's own
      // D1 table, one row per address, so a repeat signup is a no-op rather
      // than a duplicate. Nothing is sent from here.
      const body = await readJson(request);
      if (!body) return jsonResponse({ error: "invalid_json" }, 400);
      const email = String(body.email ?? "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
        return jsonResponse({ error: "invalid_email" }, 400);
      }
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const source = String(body.source ?? "home").slice(0, 40);
      await db
        .prepare(
          "INSERT OR IGNORE INTO email_subscribers (email, source, created_at) VALUES (?, ?, ?)",
        )
        .bind(email, source, new Date().toISOString())
        .run();
      return jsonResponse({ ok: true });
    }

    if (path === "/api/practice-count" && method === "GET") {
      if (!db) return jsonResponse({ count: 0 });
      const days = Math.min(Math.max(Number(url.searchParams.get("days")) || 1, 1), 30);
      if (days <= 1) {
        const row = await db.prepare("SELECT COUNT(*) AS n FROM practice_sessions WHERE date(created_at) = date('now')").first();
        return jsonResponse({ count: Number(row?.n ?? 0) });
      }
      /* The last seven days including today, beside the single-day count the
         social-proof block already shows. */
      const week = await db.prepare("SELECT COUNT(*) AS n FROM practice_sessions WHERE created_at >= datetime('now', '-6 days')").first();
      const today = await db.prepare("SELECT COUNT(*) AS n FROM practice_sessions WHERE date(created_at) = date('now')").first();
      return jsonResponse({ count: Number(today?.n ?? 0), week: Number(week?.n ?? 0) });
    }

    if (path === "/api/results-count" && method === "GET") {
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      /* Real tool results: the metronome's task_complete events of the last
         seven days including today, read from the site's own event record —
         the trust proof beside the offer, a number that happened. */
      const row = await db
        .prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND occurred_at >= datetime('now', '-6 days')")
        .first();
      return jsonResponse({
        days: 7,
        count: Number(row?.n ?? 0),
        since: new Date(Date.now() - 6 * 86400000).toISOString(),
      });
    }

    if (path === "/api/practice" && method === "GET") {
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const rows = await db.prepare("SELECT id, bpm, beats_per_bar, subdivision, seconds, note, created_at FROM practice_sessions ORDER BY created_at DESC LIMIT 200").all();
      return jsonResponse({ sessions: rows.results });
    }

    if (path === "/api/practice" && method === "POST") {
      const body = (await readJson(request)) ?? {};
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const id = crypto.randomUUID();
      await db.prepare("INSERT INTO practice_sessions (id, bpm, beats_per_bar, subdivision, seconds, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(
        id,
        Number(body.bpm ?? 120),
        Number(body.beatsPerBar ?? body.beats_per_bar ?? 4),
        String(body.subdivision ?? "none"),
        Number(body.seconds ?? 0),
        String(body.note ?? ""),
        new Date().toISOString(),
      ).run();
      return jsonResponse({ id }, 201);
    }

    const practiceMatch = path.match(/^\/api\/practice\/([^/]+)$/);
    if (practiceMatch) {
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const id = practiceMatch[1];
      if (method === "PATCH") {
        const body = (await readJson(request)) ?? {};
        await db.prepare("UPDATE practice_sessions SET note = ?, bpm = ? WHERE id = ?").bind(
          String(body.note ?? ""),
          Number(body.bpm ?? 120),
          id,
        ).run();
        return jsonResponse({ ok: true });
      }
      if (method === "DELETE") {
        await db.prepare("DELETE FROM practice_sessions WHERE id = ?").bind(id).run();
        return jsonResponse({ ok: true });
      }
    }

    if (path === "/api/recordings" && method === "GET") {
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const session = await readSession(request, env);
      if (!session) return jsonResponse({ error: "auth_required" }, 401);
      await ensureOwnerColumn(db);
      const rows = await db.prepare("SELECT id, name, sample_rate, channels, duration_seconds, created_at FROM recordings WHERE owner_email = ? ORDER BY created_at DESC LIMIT 200").bind(session.email.toLowerCase()).all();
      return jsonResponse({ recordings: rows.results });
    }

    if (path === "/api/recordings" && method === "POST") {
      const body = (await readJson(request)) ?? {};
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const session = await readSession(request, env);
      if (!session) return jsonResponse({ error: "auth_required", sign_in: "/api/auth/google/start?returnTo=/pricing/" }, 401);
      await ensureOwnerColumn(db);
      const owner = await db.prepare("SELECT * FROM users WHERE email = ?").bind(session.email.toLowerCase()).first();
      const tier = tierOf(owner, env);
      const limit = limitsOf(tier).recordings_per_month;
      if (limit <= 0) return jsonResponse({ error: "plan_required", tier, hint: "Recordings are a Studio feature: $5.99/month includes 60 recordings a month, $59.99/year includes 120." }, 403);
      const month = new Date().toISOString().slice(0, 7);
      const used = await db.prepare("SELECT COUNT(*) AS n FROM recordings WHERE owner_email = ? AND substr(created_at, 1, 7) = ?").bind(session.email.toLowerCase(), month).first();
      if (Number(used?.n ?? 0) >= limit) return jsonResponse({ error: "recording_limit_reached", tier, limit }, 402);
      const pcm = String(body.pcm ?? "");
      if (!pcm) return jsonResponse({ error: "missing_pcm" }, 400);
      const sampleRate = Number(body.sampleRate ?? 44100);
      const channels = Number(body.channels ?? 1);
      const id = crypto.randomUUID();
      const bytes = Math.floor((pcm.length * 3) / 4);
      const duration = bytes / (sampleRate * channels * 2);
      await db.prepare("INSERT INTO recordings (id, name, sample_rate, channels, duration_seconds, pcm, created_at, owner_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(
        id,
        String(body.name ?? "Take"),
        sampleRate,
        channels,
        duration,
        pcm,
        new Date().toISOString(),
        session.email.toLowerCase(),
      ).run();
      return jsonResponse({ id, duration_seconds: duration }, 201);
    }

    const downloadMatch = path.match(/^\/api\/recordings\/([^/]+)\/download$/);
    if (downloadMatch && method === "GET") {
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const session = await readSession(request, env);
      if (!session) return jsonResponse({ error: "auth_required" }, 401);
      await ensureOwnerColumn(db);
      const row = await db.prepare("SELECT name, sample_rate, channels, pcm FROM recordings WHERE id = ? AND owner_email = ?").bind(downloadMatch[1], session.email.toLowerCase()).first();
      if (!row) return jsonResponse({ error: "not_found" }, 404);
      const wav = pcmToWav(String(row.pcm), Number(row.sample_rate), Number(row.channels));
      return new Response(wav, {
        headers: {
          "Content-Type": "audio/wav",
          "Content-Disposition": `attachment; filename="${String(row.name).replace(/[^a-z0-9_-]+/gi, "-")}.wav"`,
          "Content-Length": String(wav.byteLength),
        },
      });
    }

    if (path === "/api/_site/events" && method === "POST") {
      // The site's event record (prd.md section 5): one row per event the
      // site's one helper sends at the moment it happens. The plan's own
      // purchase/refund/checkout events are recorded by the payment webhook,
      // never by this route.
      const body = (await readJson(request)) ?? {};
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const name = String(body.name ?? "");
      if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) return jsonResponse({ error: "invalid_name" }, 400);
      if (name === "purchase" || name === "refund" || name === "checkout_started" || name === "checkout_completed") {
        return jsonResponse({ error: "reserved_name" }, 400);
      }
      const props = body.props;
      if (props === null || typeof props !== "object" || Array.isArray(props)) {
        return jsonResponse({ error: "invalid_props" }, 400);
      }
      const propsText = JSON.stringify(props);
      if (propsText.length > 2000) return jsonResponse({ error: "props_too_long" }, 400);
      const visitor = request.headers.get("x-shipsite-qa-visit") || request.headers.get("cf-connecting-ip") || "anon";
      const now = Date.now();
      const hits = (eventHits.get(visitor) ?? []).filter((stamp) => now - stamp < 60_000);
      if (hits.length >= 120) return jsonResponse({ error: "rate_limited" }, 429);
      hits.push(now);
      eventHits.set(visitor, hits);
      const bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      const id = "evt_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      const occurredAt = new Date().toISOString();
      await db.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?").bind(
        new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString(),
      ).run();
      await db.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)").bind(
        id,
        name,
        String(body.path ?? new URL(request.url).pathname),
        propsText,
        occurredAt,
        String(body.sid ?? ""),
      ).run();
      return jsonResponse({ ok: true }, 201);
    }

    return jsonResponse({ error: "not_found" }, 404);
  } catch (error) {
    return jsonResponse({ error: "api_error", message: String(error?.message ?? error) }, 500);
  }
}
