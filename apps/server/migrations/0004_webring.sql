-- #46 Webring (晴空環状線): ring membership is an owner-curated flag on friend_links (#32).
-- Additive only; ring_status is maintained by the 6-hourly cron probe.
ALTER TABLE friend_links ADD COLUMN in_ring INTEGER NOT NULL DEFAULT 0;
ALTER TABLE friend_links ADD COLUMN ring_order INTEGER NOT NULL DEFAULT 100;
ALTER TABLE friend_links ADD COLUMN ring_status TEXT NOT NULL DEFAULT 'unknown'
  CHECK (ring_status IN ('unknown', 'up', 'down'));
ALTER TABLE friend_links ADD COLUMN ring_fail_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE friend_links ADD COLUMN ring_checked_at TEXT;
CREATE INDEX IF NOT EXISTS idx_friend_links_ring ON friend_links (in_ring, ring_order, id);
