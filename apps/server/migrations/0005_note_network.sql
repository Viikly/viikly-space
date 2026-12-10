-- #40 Note network: growth stage per note + [[slug]] wiki links parsed on save.
-- Additive only. After applying, call POST /api/admin/notes/links/rebuild once to index existing notes.
ALTER TABLE notes ADD COLUMN growth_stage TEXT NOT NULL DEFAULT 'evergreen'
  CHECK (growth_stage IN ('seedling', 'budding', 'evergreen'));

CREATE TABLE IF NOT EXISTS note_links (
  from_slug TEXT NOT NULL,
  to_slug TEXT NOT NULL,
  PRIMARY KEY (from_slug, to_slug)
);
CREATE INDEX IF NOT EXISTS idx_note_links_to ON note_links (to_slug);
