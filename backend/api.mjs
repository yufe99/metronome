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
  return env.DB ?? env.DATABASE ?? env.DB_MAIN ?? env.D1 ?? null;
}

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
      intro_price_usd: entry.first_payment_usd ?? entry.intro_price_usd ?? null,
      intro_ends_at: entry.intro_ends_at ?? null,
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

    if (path === "/api/pay/checkout" && method === "GET") {
      // No payment provider is connected to this site yet, so the checkout
      // button answers with a page a visitor can read rather than a raw
      // error. The plans and their prices stay on /pricing/.
      return htmlResponse(
        "Checkout is not connected yet",
        "This site has no payment provider connected, so no card can be charged from here yet. The free metronome, the tap tempo finder and every practice tool on this site work without an account.",
        503,
      );
    }

    if (path === "/api/pay/return" && method === "GET") {
      return Response.redirect(new URL("/pricing/?checkout=returned", url.origin), 302);
    }

    if (path === "/api/pay/portal" && method === "GET") {
      if (!db) return htmlResponse("Billing portal is not available", "No billing account exists for this site yet, because no payment provider is connected.", 503);
      const rows = await db.prepare("SELECT id, tier, amount_usd, created_at FROM purchases ORDER BY created_at DESC LIMIT 20").all();
      if (!rows.results.length) return htmlResponse("No billing account yet", "There is no purchase on this site yet, so there is no billing portal to open.");
      const lines = rows.results.map((row) => `<li>${row.tier} &mdash; $${Number(row.amount_usd).toFixed(2)} on ${row.created_at}</li>`).join("");
      return htmlResponse("Your purchases on this site", `<ul>${lines}</ul>`);
    }

    if (path === "/api/pay/webhook" && method === "POST") {
      const payload = (await readJson(request)) ?? {};
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      await db.prepare("INSERT INTO purchases (id, tier, amount_usd, event, created_at) VALUES (?, ?, ?, ?, ?)").bind(
        String(payload.id ?? crypto.randomUUID()),
        String(payload.tier ?? payload.metadata?.tier ?? "unknown"),
        Number(payload.amount_usd ?? 0),
        String(payload.event ?? payload.type ?? "unknown"),
        new Date().toISOString(),
      ).run();
      return jsonResponse({ ok: true });
    }

    // The site's own analytics events (task_start, task_complete, export ...).
    // The browser sends them; the Worker stores them in shipsite_events.
    if (path === "/api/_site/events" && method === "POST") {
      const body = await readJson(request);
      if (!body) return jsonResponse({ error: "invalid_json" }, 400);
      const name = String(body.name ?? "").trim();
      if (!name) return jsonResponse({ error: "missing_name" }, 400);
      // Worker-only names are never accepted from the browser.
      const workerOnly = ["purchase", "refund", "checkout_started", "checkout_completed"];
      if (workerOnly.includes(name)) {
        return jsonResponse({ error: "event_not_allowed_from_browser" }, 400);
      }
      const props = body.props && typeof body.props === "object" ? body.props : {};
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      /* The event id the contract states: "evt_" and 16 lowercase hex. */
      const id = /^evt_[0-9a-f]{16}$/.test(String(body.id ?? ""))
        ? String(body.id)
        : `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      const occurredAt = new Date().toISOString();
      const path = String(body.path ?? "");
      const sid = body.sid ? String(body.sid) : null;
      try {
        await db
          .prepare(
            "CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT, props TEXT, occurred_at TEXT NOT NULL, sid TEXT)",
          )
          .run();
      } catch {
        /* The table already exists in another shape; the insert below decides. */
      }
      try {
        await db
          .prepare(
            "INSERT OR REPLACE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)",
          )
          .bind(id, name, path, JSON.stringify(props), occurredAt, sid)
          .run();
      } catch {
        /* An older database keeps the first columns; the event still counts. */
        await db
          .prepare("INSERT INTO shipsite_events (name, payload, created_at) VALUES (?, ?, ?)")
          .bind(name, JSON.stringify(props), occurredAt)
          .run();
      }
      return jsonResponse({ ok: true, id }, 201);
    }

    if (path === "/api/contact" && method === "POST") {
      const body = await readJson(request);
      if (!body) return jsonResponse({ error: "invalid_json" }, 400);
      const email = String(body.email ?? "").trim();
      const message = String(body.message ?? "").trim();
      if (!email || !message) return jsonResponse({ error: "missing_fields" }, 400);
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      await db.prepare("INSERT INTO contact_messages (id, email, message, created_at) VALUES (?, ?, ?, ?)").bind(
        crypto.randomUUID(),
        email,
        message,
        new Date().toISOString(),
      ).run();
      return jsonResponse({ ok: true });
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
      const rows = await db.prepare("SELECT id, name, sample_rate, channels, duration_seconds, created_at FROM recordings ORDER BY created_at DESC LIMIT 200").all();
      return jsonResponse({ recordings: rows.results });
    }

    if (path === "/api/recordings" && method === "POST") {
      const body = (await readJson(request)) ?? {};
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const pcm = String(body.pcm ?? "");
      if (!pcm) return jsonResponse({ error: "missing_pcm" }, 400);
      const sampleRate = Number(body.sampleRate ?? 44100);
      const channels = Number(body.channels ?? 1);
      const id = crypto.randomUUID();
      const bytes = Math.floor((pcm.length * 3) / 4);
      const duration = bytes / (sampleRate * channels * 2);
      await db.prepare("INSERT INTO recordings (id, name, sample_rate, channels, duration_seconds, pcm, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(
        id,
        String(body.name ?? "Take"),
        sampleRate,
        channels,
        duration,
        pcm,
        new Date().toISOString(),
      ).run();
      return jsonResponse({ id, duration_seconds: duration }, 201);
    }

    const downloadMatch = path.match(/^\/api\/recordings\/([^/]+)\/download$/);
    if (downloadMatch && method === "GET") {
      if (!db) return jsonResponse({ error: "api_not_configured" }, 503);
      const row = await db.prepare("SELECT name, sample_rate, channels, pcm FROM recordings WHERE id = ?").bind(downloadMatch[1]).first();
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

    return jsonResponse({ error: "not_found" }, 404);
  } catch (error) {
    return jsonResponse({ error: "api_error", message: String(error?.message ?? error) }, 500);
  }
}
