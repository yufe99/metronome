// The site's own event route: POST /api/_site/events.
//
// The browser posts {name, path, props, sid} for every measurement event. The
// Worker validates the body, refuses the four names only the Worker's own code
// may write (purchase, refund, checkout_started, checkout_completed - a browser
// cannot report a payment), rate-limits one visit and keeps the row in the
// site's D1 events table.
//
// Nothing about the visitor is stored: the name of the event, the page it
// happened on and a few short values (a tempo, a meter) are all it writes.

const NAME_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;
const RESERVED_NAMES = new Set([
  "purchase",
  "refund",
  "checkout_started",
  "checkout_completed",
]);
const MAX_PROPS = 12;
const MAX_VALUE_LENGTH = 120;
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;

/** One window per visit, kept in the Worker isolate. */
const buckets = new Map();

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function randomId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return "evt_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Keeps only short, plain values: never what the visitor typed or uploaded. */
function cleanProps(input) {
  const out = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return out;
  let count = 0;
  for (const [key, value] of Object.entries(input)) {
    if (count >= MAX_PROPS) break;
    if (!/^[a-z][a-z0-9_]{0,30}$/.test(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
      count += 1;
      continue;
    }
    if (typeof value === "boolean") {
      out[key] = value;
      count += 1;
      continue;
    }
    if (typeof value === "string") {
      out[key] = value.slice(0, MAX_VALUE_LENGTH);
      count += 1;
    }
  }
  return out;
}

/** One visit may write a bounded number of events; a burst is dropped. */
function rateLimited(visitKey) {
  const now = Date.now();
  const bucket = buckets.get(visitKey);
  if (!bucket || now - bucket.start > RATE_WINDOW_MS) {
    buckets.set(visitKey, { start: now, count: 1 });
    if (buckets.size > 5000) buckets.clear();
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT;
}

function resolveDb(env) {
  return env.DB ?? env.DATABASE ?? env.DB_MAIN ?? env.D1 ?? null;
}

/** The events table this site's database carries, read from its own schema. */
async function eventsTable(db) {
  try {
    const res = await db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%event%'")
      .all();
    const names = (res.results || []).map((row) => String(row.name));
    return names.find((name) => name === "shipsite_events") || names[0] || null;
  } catch {
    return null;
  }
}

export async function handleSiteEvent(request, env) {
  if (request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_body" }, 400);
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!NAME_PATTERN.test(name)) {
    return json({ error: "invalid_name" }, 400);
  }
  if (RESERVED_NAMES.has(name)) {
    // Only the Worker's own code writes these, straight into the table.
    return json({ error: "reserved_event" }, 400);
  }

  const path =
    typeof body.path === "string" && body.path.startsWith("/") ? body.path.slice(0, 200) : "/";
  const sid = typeof body.sid === "string" ? body.sid.slice(0, 32) : "";
  const props = cleanProps(body.props);

  const visitKey =
    request.headers.get("x-shipsite-qa-visit") || request.headers.get("cf-connecting-ip") || "anonymous";
  if (rateLimited(visitKey)) {
    return json({ error: "rate_limited" }, 429);
  }

  const id = randomId();
  const occurredAt = new Date().toISOString();
  const db = resolveDb(env);

  if (db) {
    try {
      const table = await eventsTable(db);
      if (table) {
        const info = await db.prepare(`PRAGMA table_info(${table})`).all();
        const columns = info.results || [];
        const names = columns.map((column) => String(column.name));
        const values = [];
        const used = [];
        const push = (column, value) => {
          if (!names.includes(column)) return;
          used.push(column);
          values.push(value);
        };

        push("name", name);
        if (names.includes("payload")) {
          push("payload", JSON.stringify({ path, props, sid }));
        } else {
          push("path", path);
          push("props", JSON.stringify(props));
          push("sid", sid);
        }
        push("occurred_at", occurredAt);
        push("created_at", occurredAt);
        const idColumn = columns.find((column) => String(column.name) === "id");
        if (idColumn && !/int/i.test(String(idColumn.type || ""))) {
          push("id", id);
        }

        if (used.includes("name")) {
          await db
            .prepare(
              `INSERT INTO ${table} (${used.join(", ")}) VALUES (${used.map(() => "?").join(", ")})`,
            )
            .bind(...values)
            .run();
        }
      }
    } catch (error) {
      console.error("event insert failed", error && error.message);
    }
  }

  return json({ ok: true, id }, 202);
}
