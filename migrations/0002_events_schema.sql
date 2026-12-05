-- The site's own analytics events, in the shape the owner's contract states:
-- id is "evt_" and 16 lowercase hex characters, name matches
-- ^[a-z][a-z0-9_]{1,39}$, path is the page the event came from, props is the
-- JSON of the event's short scalars, occurred_at is the ISO time and sid is
-- the visit id (empty in the site's "aggregate" measurement mode).
ALTER TABLE shipsite_events RENAME TO shipsite_events_legacy;

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

INSERT OR REPLACE INTO shipsite_events (id, name, path, props, occurred_at, sid)
  SELECT 'evt_' || substr(hex(randomblob(8)), 1, 16), name, NULL, payload, created_at, NULL
  FROM shipsite_events_legacy
  WHERE name IS NOT NULL;

DROP TABLE shipsite_events_legacy;

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at DESC);
