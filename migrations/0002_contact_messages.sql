-- The contact form's table, per the backend contract.
-- Applied with:
--   npx wrangler d1 execute metronome-preview --remote --file=migrations/0002_contact_messages.sql
--   npx wrangler d1 execute metronome-production --remote --file=migrations/0002_contact_messages.sql
-- Safe to apply repeatedly.

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_contact_created ON shipsite_contact_messages (created_at DESC);
