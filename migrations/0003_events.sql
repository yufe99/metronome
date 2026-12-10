-- The event record behind the site's measurement section (prd.md ﾧ5 and the
-- Worker route POST /api/_site/events). The earlier shipsite_events table
-- held rows with an integer id and no path/props/occurred_at/sid columns the
-- contract names, so it is recreated here with the shape the route writes:
-- id "evt_" + 16 lowercase hex, name, path, props, occurred_at, sid.
DROP TABLE IF EXISTS shipsite_events;
CREATE TABLE shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS shipsite_events_occurred_at ON shipsite_events (occurred_at);
