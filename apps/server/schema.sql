-- Cloudflare D1 Schema for viikly-space (SQLite compatible)
-- Run locally:  wrangler d1 execute viikly-db --local --file=schema.sql
-- Run remotely: wrangler d1 execute viikly-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS site_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subdomain_url TEXT NOT NULL,
  subdomain_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_url TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#0EA5E9',
  category TEXT NOT NULL,
  tech_tags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'LIVE',
  show_on_portal INTEGER NOT NULL DEFAULT 0,
  show_on_me INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS skills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 3,
  badge_text TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS timeline (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  tag TEXT NOT NULL DEFAULT 'MILESTONE',
  sort_order INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS social_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  handle TEXT NOT NULL,
  url_or_value TEXT NOT NULL,
  action_type TEXT NOT NULL DEFAULT 'LINK',
  icon_key TEXT NOT NULL DEFAULT 'globe',
  sort_order INTEGER NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS media_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  filename TEXT NOT NULL UNIQUE,
  url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  content_md TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Engineering',
  tags TEXT NOT NULL DEFAULT '[]',
  published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Query performance & ordering indexes
CREATE INDEX IF NOT EXISTS idx_projects_portal_sort ON projects (show_on_portal, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_projects_me_sort ON projects (show_on_me, sort_order, id);
CREATE INDEX IF NOT EXISTS idx_notes_published_sort ON notes (published, sort_order, id DESC);
CREATE INDEX IF NOT EXISTS idx_skills_sort ON skills (sort_order, id);
CREATE INDEX IF NOT EXISTS idx_timeline_sort ON timeline (sort_order, id);
CREATE INDEX IF NOT EXISTS idx_socials_sort ON social_links (sort_order, id);
CREATE INDEX IF NOT EXISTS idx_media_created ON media_assets (id DESC);
