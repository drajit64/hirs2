-- V3.1 — Cloudflare D1 schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS institutions (id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT, state TEXT, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')));

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  institution_id TEXT, workplace TEXT NOT NULL DEFAULT 'researcher',
  role TEXT NOT NULL DEFAULT 'member', password_hash TEXT NOT NULL, password_salt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', created_at TEXT DEFAULT (datetime('now')),
  approved_at TEXT, approved_by TEXT, FOREIGN KEY (institution_id) REFERENCES institutions(id));
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE);

CREATE TABLE IF NOT EXISTS step_progress (user_id TEXT NOT NULL, workplace TEXT NOT NULL, step_index INTEGER NOT NULL, done INTEGER DEFAULT 0, updated_at TEXT DEFAULT (datetime('now')), PRIMARY KEY (user_id, workplace, step_index));

CREATE TABLE IF NOT EXISTS work_records (
  id TEXT PRIMARY KEY, workplace TEXT NOT NULL, module_key TEXT NOT NULL,
  title TEXT NOT NULL, detail TEXT, file_name TEXT, file_size INTEGER, mime TEXT, r2_key TEXT,
  owner_id TEXT, institution_id TEXT, created_at TEXT DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_records_scope ON work_records(workplace, module_key);

CREATE TABLE IF NOT EXISTS proposals (id TEXT PRIMARY KEY, ref TEXT UNIQUE NOT NULL, title TEXT NOT NULL, researcher TEXT, institution TEXT, status TEXT DEFAULT 'Draft', stage TEXT, next_action TEXT, owner_id TEXT, institution_id TEXT, created_at TEXT DEFAULT (datetime('now')));

CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, ref TEXT UNIQUE NOT NULL, request_type TEXT, service TEXT, priority TEXT DEFAULT 'Normal', name TEXT, institution TEXT, email TEXT, details TEXT, status TEXT DEFAULT 'Submitted', owner_id TEXT, created_at TEXT DEFAULT (datetime('now')));

CREATE TABLE IF NOT EXISTS trainings (id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT DEFAULT 'Training', mode TEXT DEFAULT 'In person', start_at TEXT, end_at TEXT, venue TEXT, capacity INTEGER, description TEXT, status TEXT DEFAULT 'Published', owner_id TEXT, institution_id TEXT, created_at TEXT DEFAULT (datetime('now')));

CREATE TABLE IF NOT EXISTS materials (id TEXT PRIMARY KEY, training_id TEXT NOT NULL, name TEXT NOT NULL, mime TEXT, size INTEGER, r2_key TEXT NOT NULL, uploaded_by TEXT, uploaded_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (training_id) REFERENCES trainings(id) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS idx_materials_training ON materials(training_id);

CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, title TEXT NOT NULL, type TEXT, institution TEXT, start_at TEXT, end_at TEXT, venue TEXT, capacity INTEGER, description TEXT, status TEXT DEFAULT 'Published', owner_id TEXT, created_at TEXT DEFAULT (datetime('now')));

CREATE TABLE IF NOT EXISTS abstracts (id TEXT PRIMARY KEY, event_id TEXT NOT NULL, title TEXT, author TEXT, keywords TEXT, abstract TEXT, status TEXT DEFAULT 'Submitted', created_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE);

CREATE TABLE IF NOT EXISTS registrations (id TEXT PRIMARY KEY, event_id TEXT NOT NULL, name TEXT, email TEXT, token TEXT UNIQUE, attended INTEGER DEFAULT 0, created_at TEXT DEFAULT (datetime('now')), FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE);
