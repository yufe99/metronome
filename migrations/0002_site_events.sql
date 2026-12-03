-- The site's own event record, in the shape the site's Worker writes:
-- id "evt_" + 16 hex, name, path, props, occurred_at.
--
-- The first migration created the table with an integer key and a single
-- payload column. Nothing wrote to it (the route did not exist yet), so the
-- table is rebuilt here in the shape the event helper and the site's own
-- reporting expect.
DROP TABLE IF EXISTS shipsite_events;

CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred ON shipsite_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name);
