-- The site's own Worker writes these tables; this file is the schema the
-- build check's smoke worker seeds its D1 from, and it mirrors
-- migrations/0001_init.sql, 0002_contact_messages.sql and 0003_events.sql
-- (the final shape of every table, safe to apply repeatedly).

-- Messages sent through the contact form on /contact/.
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- A practice the visitor logged (paid plans only; the Free plan stores none).
CREATE TABLE IF NOT EXISTS practice_sessions (
  id TEXT PRIMARY KEY,
  bpm INTEGER NOT NULL,
  beats_per_bar INTEGER NOT NULL,
  subdivision TEXT NOT NULL DEFAULT 'none',
  seconds INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- A recorded take (Studio plan only), kept as base64 PCM in D1.
CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sample_rate INTEGER NOT NULL,
  channels INTEGER NOT NULL,
  duration_seconds REAL NOT NULL DEFAULT 0,
  pcm TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- One row per paid purchase, written by the payment webhook.
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  amount_usd REAL NOT NULL DEFAULT 0,
  event TEXT NOT NULL DEFAULT 'unknown',
  created_at TEXT NOT NULL
);

-- The contact form's table, per the backend contract.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- The event record behind the site's measurement section (prd.md B5 and
-- the Worker route POST /api/_site/events): id "evt_" + 16 lowercase hex,
-- name, path, props, occurred_at, sid. The results-count route reads it.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_practice_created ON practice_sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recordings_created ON recordings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipsite_contact_created ON shipsite_contact_messages (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
