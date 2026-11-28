-- Tables the site's own API writes: the contact form, the practice log,
-- saved takes and the purchases a connected payment provider reports.
-- Safe to apply repeatedly.

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS practice_sessions (
  id TEXT PRIMARY KEY,
  bpm INTEGER NOT NULL,
  beats_per_bar INTEGER NOT NULL,
  subdivision TEXT NOT NULL DEFAULT 'none',
  seconds INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sample_rate INTEGER NOT NULL,
  channels INTEGER NOT NULL,
  duration_seconds REAL NOT NULL DEFAULT 0,
  pcm TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  amount_usd REAL NOT NULL DEFAULT 0,
  event TEXT NOT NULL DEFAULT 'unknown',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_practice_created ON practice_sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recordings_created ON recordings (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_created ON contact_messages (created_at DESC);
