-- Phase 1 (#3): Field Notes view & like counters.
-- Additive only: existing rows keep all data and start at 0.
-- Apply with: npx wrangler d1 migrations apply viikly-db --remote
ALTER TABLE notes ADD COLUMN views_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE notes ADD COLUMN likes_count INTEGER NOT NULL DEFAULT 0;
