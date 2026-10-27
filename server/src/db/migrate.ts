import { DatabaseSync } from 'node:sqlite';
import { getDb } from './connection.js';

export function runMigrations(db?: DatabaseSync): void {
  const targetDb = db || getDb();

  targetDb.exec(`
    -- 1. USERS
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      full_name TEXT NOT NULL,
      usn TEXT UNIQUE,
      department TEXT DEFAULT 'CSE',
      semester INTEGER,
      section TEXT,
      phone TEXT,
      avatar_url TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      auth_provider TEXT NOT NULL DEFAULT 'local',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. ROLES
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL,
      permissions TEXT NOT NULL
    );

    -- 3. USER_ROLES (junction)
    CREATE TABLE IF NOT EXISTS user_roles (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
      assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, role_id)
    );

    -- 4. MAGAZINE ISSUES (COSMOBIT)
    CREATE TABLE IF NOT EXISTS magazine_issues (
      id TEXT PRIMARY KEY,
      volume INTEGER NOT NULL,
      issue_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      theme TEXT,
      editorial_note TEXT,
      cover_image_url TEXT NOT NULL,
      pdf_url TEXT NOT NULL,
      pdf_size_bytes INTEGER DEFAULT 0,
      download_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft',
      published_at TEXT,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (volume, issue_number)
    );

    -- 5. ARTICLES
    CREATE TABLE IF NOT EXISTS articles (
      id TEXT PRIMARY KEY,
      issue_id TEXT REFERENCES magazine_issues(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL,
      tags TEXT,
      author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL DEFAULT 'Student Contributor',
      cover_image_url TEXT,
      read_time_minutes INTEGER DEFAULT 5,
      views_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft',
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 6. EVENTS (COSMOS & CSE Dept)
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      banner_url TEXT,
      venue TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      registration_deadline TEXT NOT NULL,
      max_capacity INTEGER NOT NULL DEFAULT 100,
      current_count INTEGER NOT NULL DEFAULT 0,
      eligible_branches TEXT DEFAULT '["CSE", "ISE", "AIML", "ECE", "ALL"]',
      eligible_semesters TEXT DEFAULT '[1,2,3,4,5,6,7,8]',
      is_registration_open INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'upcoming',
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 7. EVENT REGISTRATIONS
    CREATE TABLE IF NOT EXISTS event_registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      registration_ref TEXT UNIQUE NOT NULL,
      student_name TEXT NOT NULL,
      usn TEXT NOT NULL,
      email TEXT NOT NULL,
      department TEXT NOT NULL DEFAULT 'CSE',
      semester INTEGER NOT NULL,
      section TEXT NOT NULL,
      phone TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (event_id, usn)
    );

    -- 8. AUDIT LOGS
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_email TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 9. PLATFORM SETTINGS
    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_by TEXT REFERENCES users(id),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- INDEXES
    CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status, published_at);
    CREATE INDEX IF NOT EXISTS idx_articles_issue_id ON articles(issue_id);
    CREATE INDEX IF NOT EXISTS idx_events_status_start ON events(status, start_time);
    CREATE INDEX IF NOT EXISTS idx_registrations_event ON event_registrations(event_id);
    CREATE INDEX IF NOT EXISTS idx_registrations_usn ON event_registrations(usn);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
  `);

  console.log('✓ Database schema migrations applied successfully.');
}

// Allow direct execution
if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('migrate.ts')) {
  runMigrations();
}
