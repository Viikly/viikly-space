-- #122: visitor replies. A reply is a guestbook row pointing at its top-level message
-- (one flat level), so it shares moderation, fingerprinting and the owner's reply field.
-- Additive only.
ALTER TABLE guestbook_messages ADD COLUMN parent_id INTEGER;
CREATE INDEX IF NOT EXISTS idx_guestbook_parent ON guestbook_messages (parent_id, status, created_at, id);
