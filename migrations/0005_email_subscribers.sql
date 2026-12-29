-- Email capture under the home-page tool (POST /api/subscribe).
CREATE TABLE IF NOT EXISTS email_subscribers (
  email TEXT PRIMARY KEY,
  source TEXT NOT NULL DEFAULT 'home',
  created_at TEXT NOT NULL
);
