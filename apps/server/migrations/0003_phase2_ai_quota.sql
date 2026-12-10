-- Phase 2 (#48): global daily Workers AI call counter for Yui Guide.
-- One row per UTC day; incremented with a conditional atomic UPDATE so concurrent
-- isolates can never exceed the configured daily limit.
CREATE TABLE IF NOT EXISTS ai_daily_usage (
  day TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
