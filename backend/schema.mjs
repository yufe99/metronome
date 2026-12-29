// The tables this Worker's routes read and write, in the shape the routes
// use them. migrations/*.sql is the record applied to the site's own D1
// databases (wrangler d1 migrations apply); this list is the same schema in
// its final shape, so a database the Worker is bound to that has not had the
// migrations applied yet serves the route with its real count or write
// instead of a 500 "no such table". Every statement is idempotent and runs
// only after a statement has failed for a missing table, so a migrated
// database never pays for it.

export const SCHEMA_STATEMENTS = [
  // A practice the visitor logged (POST /api/practice).
  `CREATE TABLE IF NOT EXISTS practice_sessions (
  id TEXT PRIMARY KEY,
  bpm INTEGER NOT NULL,
  beats_per_bar INTEGER NOT NULL,
  subdivision TEXT NOT NULL DEFAULT 'none',
  seconds INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
)`,

  // A recorded take (POST /api/recordings).
  `CREATE TABLE IF NOT EXISTS recordings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sample_rate INTEGER NOT NULL,
  channels INTEGER NOT NULL,
  duration_seconds REAL NOT NULL DEFAULT 0,
  pcm TEXT NOT NULL,
  created_at TEXT NOT NULL,
  owner_email TEXT
)`,

  // One row per paid purchase, written by the payment webhook.
  `CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  amount_usd REAL NOT NULL DEFAULT 0,
  event TEXT NOT NULL DEFAULT 'unknown',
  created_at TEXT NOT NULL
)`,

  // Messages sent through the contact form on /contact/.
  `CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
)`,

  // The site's own event record (POST /api/_site/events).
  `CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
)`,


  // Email capture under the home-page tool (POST /api/subscribe).
  `CREATE TABLE IF NOT EXISTS email_subscribers (
  email TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'home',
  created_at TEXT NOT NULL
)`,

  `CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY, name TEXT, picture TEXT,
  plan TEXT NOT NULL DEFAULT 'free', pro_until INTEGER,
  waffo_plan TEXT, billing_period TEXT, pro_source TEXT, pro_environment TEXT,
  created_at TEXT, updated_at TEXT
)`,
  `CREATE TABLE IF NOT EXISTS waffo_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS waffo_orders (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, plan TEXT NOT NULL, amount TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', environment TEXT NOT NULL,
  created_at TEXT NOT NULL, credited_at TEXT
)`,
  `CREATE TABLE IF NOT EXISTS waffo_dedup (k TEXT PRIMARY KEY, at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS saved_practices (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, title TEXT NOT NULL DEFAULT 'Practice',
  settings TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_saved_practices_email ON saved_practices (email, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_practice_created ON practice_sessions (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_recordings_created ON recordings (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_shipsite_contact_created ON shipsite_contact_messages (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at)`,
];
