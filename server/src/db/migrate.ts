import { DatabaseSync } from 'node:sqlite';
import { getDb } from './connection.js';

function addColumnIfNotExists(db: DatabaseSync, table: string, column: string, typeDef: string) {
  try {
    const tableInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
    const exists = tableInfo.some((col: any) => col.name === column);
    if (!exists) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${typeDef}`);
    }
  } catch (e) {
    // ignore
  }
}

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

    -- 8. EVENT COORDINATORS (Per-Event Delegation)
    CREATE TABLE IF NOT EXISTS event_coordinators (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'student_coordinator',
      assigned_by TEXT REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (event_id, user_id)
    );

    -- 9. BADGES & GAMIFIED PARTICIPATION REWARDS
    CREATE TABLE IF NOT EXISTS badges (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'participation'
    );

    CREATE TABLE IF NOT EXISTS user_badges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      badge_id TEXT NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
      event_id TEXT REFERENCES events(id) ON DELETE SET NULL,
      awarded_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, badge_id, event_id)
    );

    -- 10. VERIFIABLE CERTIFICATES (Participants & Winners)
    CREATE TABLE IF NOT EXISTS certificates (
      id TEXT PRIMARY KEY,
      certificate_ref TEXT UNIQUE NOT NULL,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipient_name TEXT NOT NULL,
      recipient_usn TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'participation',
      title TEXT NOT NULL,
      description TEXT,
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      issued_by TEXT REFERENCES users(id)
    );

    -- 11. ACHIEVEMENTS & HIGHLIGHTS (Public Wall / Extracted from Magazine)
    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      student_name TEXT NOT NULL,
      usn TEXT,
      academic_year TEXT NOT NULL,
      source_magazine_id TEXT REFERENCES magazine_issues(id) ON DELETE SET NULL,
      source_event_id TEXT REFERENCES events(id) ON DELETE SET NULL,
      image_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 12. NOTIFICATIONS & TIMELY BROADCASTS
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      target_audience TEXT NOT NULL DEFAULT 'all',
      event_id TEXT REFERENCES events(id) ON DELETE SET NULL,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 13. AUDIT LOGS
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

    -- 14. PLATFORM SETTINGS
    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      description TEXT,
      updated_by TEXT REFERENCES users(id),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 15. DOCUMENTS / PROOF ARTIFACTS
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      filename TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 16. EVENT PAYMENTS & UPI RECONCILIATION
    CREATE TABLE IF NOT EXISTS event_payments (
      id TEXT PRIMARY KEY,
      registration_id TEXT NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
      event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      amount INTEGER NOT NULL DEFAULT 0,
      target_upi_id TEXT NOT NULL,
      payment_status TEXT NOT NULL CHECK(payment_status IN ('PENDING', 'UNDER_REVIEW', 'CONFIRMED', 'REJECTED')),
      transaction_ref TEXT,
      proof_doc_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
      rejection_reason TEXT,
      verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- INDEXES
    CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status, published_at);
    CREATE INDEX IF NOT EXISTS idx_articles_issue_id ON articles(issue_id);
    CREATE INDEX IF NOT EXISTS idx_events_status_start ON events(status, start_time);
    CREATE INDEX IF NOT EXISTS idx_registrations_event ON event_registrations(event_id);
    CREATE INDEX IF NOT EXISTS idx_registrations_usn ON event_registrations(usn);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_certificates_ref ON certificates(certificate_ref);
    CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);
    CREATE INDEX IF NOT EXISTS idx_certificates_event ON certificates(event_id);
    CREATE INDEX IF NOT EXISTS idx_user_badges_user ON user_badges(user_id);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_tx_ref ON event_payments(transaction_ref) WHERE transaction_ref IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_payments_event_status ON event_payments(event_id, payment_status);
    CREATE INDEX IF NOT EXISTS idx_issues_status_pub ON magazine_issues(status, published_at);
    CREATE INDEX IF NOT EXISTS idx_issues_year ON magazine_issues(academic_year);
    CREATE INDEX IF NOT EXISTS idx_event_coords_event ON event_coordinators(event_id);
    CREATE INDEX IF NOT EXISTS idx_event_coords_user ON event_coordinators(user_id);
    CREATE INDEX IF NOT EXISTS idx_event_coords_usn ON event_coordinators(usn);
    CREATE INDEX IF NOT EXISTS idx_achievements_usn ON achievements(usn);
    CREATE INDEX IF NOT EXISTS idx_achievements_year ON achievements(academic_year);
    CREATE INDEX IF NOT EXISTS idx_achievements_status ON achievements(status);
    CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_audience ON notifications(target_audience);
    CREATE INDEX IF NOT EXISTS idx_notifications_event ON notifications(event_id);
    CREATE INDEX IF NOT EXISTS idx_user_roles_role ON user_roles(role_id);
  `);

  // Dynamically add columns for tables that already existed
  addColumnIfNotExists(targetDb, 'users', 'bio', 'TEXT');
  addColumnIfNotExists(targetDb, 'users', 'is_first_login_completed', 'INTEGER NOT NULL DEFAULT 1');
  addColumnIfNotExists(targetDb, 'users', 'otp_code', 'TEXT');
  addColumnIfNotExists(targetDb, 'users', 'otp_expires_at', 'TEXT');

  addColumnIfNotExists(targetDb, 'events', 'proposed_by', 'TEXT REFERENCES users(id)');
  addColumnIfNotExists(targetDb, 'events', 'approval_status', "TEXT NOT NULL DEFAULT 'approved'");
  addColumnIfNotExists(targetDb, 'events', 'rejection_reason', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'event_type', "TEXT DEFAULT 'Technical'");
  addColumnIfNotExists(targetDb, 'events', 'participant_details', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'documentation_format', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'event_mode', "TEXT DEFAULT 'Offline'");
  addColumnIfNotExists(targetDb, 'events', 'prizes_rewards', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'reminder_timing', "TEXT DEFAULT '1 day before'");
  addColumnIfNotExists(targetDb, 'events', 'poster_url', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'promotional_text', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'report_template', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'post_event_report', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'report_status', "TEXT DEFAULT 'draft'");
  addColumnIfNotExists(targetDb, 'events', 'certificate_template_url', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'auto_issue_certificates', 'INTEGER NOT NULL DEFAULT 1');
  addColumnIfNotExists(targetDb, 'events', 'is_paid', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfNotExists(targetDb, 'events', 'fee_amount', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfNotExists(targetDb, 'events', 'coordinator_upi_id', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'coordinator_upi_name', 'TEXT');
  addColumnIfNotExists(targetDb, 'events', 'upi_configured_by', 'TEXT REFERENCES users(id)');
  addColumnIfNotExists(targetDb, 'events', 'upi_locked', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfNotExists(targetDb, 'events', 'event_gallery', "TEXT DEFAULT '[]'");

  addColumnIfNotExists(targetDb, 'event_registrations', 'attended', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfNotExists(targetDb, 'event_registrations', 'attended_at', 'TEXT');
  addColumnIfNotExists(targetDb, 'event_registrations', 'verified_by', 'TEXT REFERENCES users(id)');

  addColumnIfNotExists(targetDb, 'event_coordinators', 'usn', 'TEXT');

  addColumnIfNotExists(targetDb, 'achievements', 'status', "TEXT NOT NULL DEFAULT 'approved'");
  addColumnIfNotExists(targetDb, 'achievements', 'approved_by', 'TEXT REFERENCES users(id)');

  // Ensure 'faculty' role exists
  targetDb.exec(`
    INSERT OR IGNORE INTO roles (id, name, description, permissions) VALUES
    ('role_faculty', 'faculty', 'General Department Faculty Member', '["view_students", "view_reports", "verify_attendance", "view_events"]');
  `);

  console.log('✓ Database schema migrations applied successfully.');
}

// Allow direct execution
if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('migrate.ts')) {
  runMigrations();
}
