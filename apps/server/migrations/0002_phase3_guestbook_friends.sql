-- Phase 3 (#31 / #32): Guestbook (moderated, default PENDING) and owner-curated friend links.
-- Additive only.
CREATE TABLE IF NOT EXISTS guestbook_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'HIDDEN')),
  reply TEXT NOT NULL DEFAULT '',
  replied_at TEXT,
  -- HMAC-SHA256 visitor fingerprint (never the raw IP), used for D1-backed rate limiting
  visitor_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_guestbook_status_created ON guestbook_messages (status, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_guestbook_visitor_created ON guestbook_messages (visitor_hash, created_at);

CREATE TABLE IF NOT EXISTS friend_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_friend_links_sort ON friend_links (enabled, sort_order, id);
