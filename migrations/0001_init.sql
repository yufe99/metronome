-- The tables the site's own Worker writes.
-- Applied with:
--   npx wrangler d1 migrations apply DB --env preview --remote
--   npx wrangler d1 migrations apply DB --env production --remote

-- Messages sent through the contact form on /contact/.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- The site's own analytics events (POST /api/_site/events).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  payload TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A saved practice setup (paid plans only; the Free plan stores none).
CREATE TABLE IF NOT EXISTS shipsite_practices (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  bpm REAL NOT NULL,
  meter TEXT NOT NULL,
  subdivision TEXT,
  swing REAL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS shipsite_practices_device ON shipsite_practices (device_id);

-- A recorded take (Studio plan only), kept as base64 audio in D1.
CREATE TABLE IF NOT EXISTS shipsite_recordings (
  id TEXT PRIMARY KEY,
  device_id TEXT NOT NULL,
  title TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  audio_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS shipsite_recordings_device ON shipsite_recordings (device_id);

-- One row per paid purchase, written by the payment webhook.
CREATE TABLE IF NOT EXISTS shipsite_subscriptions (
  id TEXT PRIMARY KEY,
  tier_id TEXT NOT NULL,
  email TEXT,
  amount_usd REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
