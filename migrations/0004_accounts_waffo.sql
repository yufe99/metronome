-- Accounts + Waffo subscription checkout (2026-12-14).
CREATE TABLE IF NOT EXISTS users (
  email TEXT PRIMARY KEY, name TEXT, picture TEXT,
  plan TEXT NOT NULL DEFAULT 'free', pro_until INTEGER,
  waffo_plan TEXT, billing_period TEXT, pro_source TEXT, pro_environment TEXT,
  created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS waffo_kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS waffo_orders (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, plan TEXT NOT NULL, amount TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', environment TEXT NOT NULL,
  created_at TEXT NOT NULL, credited_at TEXT
);
CREATE TABLE IF NOT EXISTS waffo_dedup (k TEXT PRIMARY KEY, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS saved_practices (
  id TEXT PRIMARY KEY, email TEXT NOT NULL, title TEXT NOT NULL DEFAULT 'Practice',
  settings TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_saved_practices_email ON saved_practices (email, created_at DESC);
