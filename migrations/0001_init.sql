-- The tables the site's own Worker writes.
-- Applied with:
--   npx wrangler d1 execute metronome-preview --remote --file=migrations/0001_init.sql
--   npx wrangler d1 execute metronome-production --remote --file=migrations/0001_init.sql
-- Safe to apply repeatedly.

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

-- The site's own analytics events (POST /api/_site/events).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  payload TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_practice_created ON practice_sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recordings_created ON recordings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages (created_at DESC);
