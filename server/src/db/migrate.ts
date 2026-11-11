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
      gdrive_url TEXT,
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
    CREATE INDEX IF NOT EXISTS idx_achievements_usn ON achievements(usn);
    CREATE INDEX IF NOT EXISTS idx_achievements_year ON achievements(academic_year);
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
  try { targetDb.exec("CREATE INDEX IF NOT EXISTS idx_event_coords_usn ON event_coordinators(usn);"); } catch {}

  addColumnIfNotExists(targetDb, 'achievements', 'status', "TEXT NOT NULL DEFAULT 'approved'");
  try { targetDb.exec("CREATE INDEX IF NOT EXISTS idx_achievements_status ON achievements(status);"); } catch {}
  addColumnIfNotExists(targetDb, 'achievements', 'approved_by', 'TEXT REFERENCES users(id)');

  addColumnIfNotExists(targetDb, 'magazine_issues', 'gdrive_url', 'TEXT');

  // Ensure roles and coordinator permissions are updated
  targetDb.exec(`
    INSERT INTO roles (id, name, description, permissions) VALUES
    ('role_faculty_coordinator', 'faculty_coordinator', 'COSMOS Faculty Coordinator', '["admin:access", "events:read", "events:write", "events:export", "registrations:manage", "issues:read", "issues:write", "issues:publish", "articles:read", "articles:write", "articles:publish", "students:manage", "attendance:verify", "users:read"]'),
    ('role_faculty', 'faculty', 'General Department Faculty Member', '["view_students", "view_reports", "verify_attendance", "view_events", "events:read", "registrations:read", "students:read", "reports:read"]')
    ON CONFLICT(name) DO UPDATE SET permissions = excluded.permissions;
  `);

  // Ensure exemplary past Cultural & Sports events with rich retrospective galleries exist
  seedSamplePastGlimpseEvents(targetDb);

  console.log('✓ Database schema migrations applied successfully.');
}

function seedSamplePastGlimpseEvents(targetDb: any) {
  try {
    const kalaGallery = JSON.stringify([
      {
        id: "kala_1",
        url: "https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=1200&q=80",
        caption: "Inaugural classical invocation dance by Sem 6 troupe in the Open Air Amphitheatre",
        photographer_credit: "Rahul K., Sem 4 CSE",
        tag: "Stage & Performance"
      },
      {
        id: "kala_2",
        url: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1200&q=80",
        caption: "Auditorium crowd cheering during the departmental unplugged acoustic battle",
        photographer_credit: "Sneha P., Sem 6 CSE",
        tag: "Audience & Atmosphere"
      },
      {
        id: "kala_3",
        url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=1200&q=80",
        caption: "Solo violin and percussion jugalbandi showcase by 4JN23CS012",
        photographer_credit: "Rahul K., Sem 4 CSE",
        tag: "Stage & Performance"
      },
      {
        id: "kala_4",
        url: "https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=1200&q=80",
        caption: "Dr. Jalesh Kumar and faculty coordinators conferring the Overall Rolling Trophy to Sem 6 Section B",
        photographer_credit: "Varun M., Sem 8 CSE",
        tag: "Podium & Award"
      },
      {
        id: "kala_5",
        url: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&q=80",
        caption: "Backstage coordination and audio mixer desk operated by COSMOS student council leads",
        photographer_credit: "Sneha P., Sem 6 CSE",
        tag: "Behind the Scenes"
      }
    ]);

    const kalaReport = `### Executive Summary & Proceedings:
COSMOS Kala Utsav 2026 concluded with unprecedented participation from all 8 semesters and sections of the Computer Science & Engineering department. The assembly commenced with lighting of the lamp by Principal Dr. Y. Vijaya Kumar and HoD Dr. Jalesh Kumar, followed by 18 stage performances spanning classical arts, street theatre, and musical bands.

### Prize Winners & Distinctions:
- 1st Place (Overall Champions Trophy): Sem 6 Section B - Theatrical & Choral Ensemble (₹10,000 & Rolling Cup)
- 2nd Place (Silver Distinction): Sem 4 Section A - Classical Fusion Dance (₹6,000)
- 3rd Place (Bronze Distinction): Sem 2 Section C - Contemporary Mime Showcase (₹4,000)
- Best Performer Distinction: Aditi Sharma (4JN23CS012, Sem 4) - Classical Solo Vocal
- Special Commendation: Section D Street Play Troupe on "Cyber Ethics & AI Misinformation"

### Pedagogical Outcomes & Student Reception:
- Cultivated creative expression, cross-semester teamwork, and public stage confidence across 312 students.
- Successfully raised funds for student tech symposiums and fostered deep faculty-student bonding.
- Zero disciplinary incidents with dynamic volunteer security and real-time attendance check-in.`;

    const sportsGallery = JSON.stringify([
      {
        id: "sports_1",
        url: "https://images.unsplash.com/photo-1531415074868-036b107e775a?w=1200&q=80",
        caption: "Final over boundary hit sealing victory for Sem 6 Section A in the Cricket Grand Finale",
        photographer_credit: "Kiran S., Sem 6 CSE",
        tag: "Sports Action"
      },
      {
        id: "sports_2",
        url: "https://images.unsplash.com/photo-1546519638-68e109498ffc?w=1200&q=80",
        caption: "Intense rally in the Table Tennis finals between Sem 4 and Sem 8 champions",
        photographer_credit: "Kiran S., Sem 6 CSE",
        tag: "Sports Action"
      },
      {
        id: "sports_3",
        url: "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200&q=80",
        caption: "LAN Gaming arena in Seminar Hall 2 during the Valorant Inter-Section Semifinals",
        photographer_credit: "Manjunath H., Sem 4 CSE",
        tag: "Sports Action"
      },
      {
        id: "sports_4",
        url: "https://images.unsplash.com/photo-1578269174936-2709b6aeb913?w=1200&q=80",
        caption: "Prof. Chakrapani presenting the Rolling Sports Trophy to Sem 4 Section B Champions",
        photographer_credit: "Varun M., Sem 8 CSE",
        tag: "Podium & Award"
      }
    ]);

    const sportsReport = `### Executive Summary & Proceedings:
The 3-day CSE Inter-Section Premier League was organized under the auspices of COSMOS with active sportsmanship displayed by over 238 athletes across all batches. Games included Box Cricket, 5v5 Futsal, Badminton, and Valorant LAN Gaming.

### Prize Winners & Distinctions:
- 1st Place (Overall Champions Trophy): Sem 4 Section B (Cricket & Futsal Champions - Rolling Cup)
- 2nd Place (Runners-Up): Sem 6 Section A (Badminton & Table Tennis Champions)
- 3rd Place (Consolation Prize): Sem 8 Section C
- Player of the Tournament: Adarsh G Shet (4JN23CS005, Sem 4) - 148 runs & 7 wickets
- Esports LAN Champions: Sem 6 Frag Masters (Valorant 13-9 Victory)

### Pedagogical Outcomes & Student Reception:
- Instilled athletic discipline, fast decision-making, and camaraderie outside classroom hours.
- Highest student turnout in recent department sports history with zero injuries reported.`;

    const staffUser = targetDb.prepare("SELECT id FROM users WHERE email LIKE '%coord%' OR email LIKE '%admin%' OR email LIKE '%hod%' LIMIT 1").get() as any;
    const createdBy = staffUser?.id || null;

    const upsertStmt = targetDb.prepare(`
      INSERT OR REPLACE INTO events (
        id, title, slug, category, event_type, description, venue,
        start_time, end_time, registration_deadline, max_capacity, current_count,
        is_registration_open, status, created_by, poster_url, promotional_text,
        event_gallery, post_event_report, report_status, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    upsertStmt.run(
      'evt_kala_utsav_2026',
      'COSMOS Kala Utsav: Annual Cultural Fest & Ethnic Spectacle',
      'cosmos-kala-utsav-2026',
      'Cultural',
      'Cultural',
      'The premier departmental cultural extravaganza featuring classical Bharatanatyam, acoustic unplugged bands, street plays on digital ethics, and ethnic fashion pageant.',
      'Open Air Amphitheatre & CSE Quadrangle, JNNCE',
      '2026-04-18T09:30:00.000Z',
      '2026-04-18T19:00:00.000Z',
      '2026-04-16T18:00:00.000Z',
      350,
      312,
      0,
      'completed',
      createdBy,
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80',
      'Immerse in an evening of vibrant melody, classical grace, and peer camaraderie at the flagship COSMOS Cultural Assembly.',
      kalaGallery,
      kalaReport,
      'submitted',
      'approved'
    );

    upsertStmt.run(
      'evt_premier_league_2026',
      'CSE Inter-Section Premier League & Esports Cup',
      'cse-premier-league-esports-2026',
      'Sports',
      'Sports',
      'Annual intra-department athletic and esports tournament. Features box cricket, 5-a-side futsal, table tennis singles/doubles, badminton, and competitive LAN gaming.',
      'JNNCE Main Sports Arena & MCA Indoor Hall',
      '2026-04-08T08:30:00.000Z',
      '2026-04-10T18:00:00.000Z',
      '2026-04-06T18:00:00.000Z',
      250,
      238,
      0,
      'completed',
      createdBy,
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1200&q=80',
      'Unleash your athletic prowess and tactical gaming strategy. Clash of the Sections for eternal departmental glory.',
      sportsGallery,
      sportsReport,
      'submitted',
      'approved'
    );

    // Also link event coordinators for them if scholars exist
    const studentUser = targetDb.prepare("SELECT id, usn FROM users WHERE usn IS NOT NULL LIMIT 1").get() as any;
    if (studentUser && createdBy) {
      targetDb.prepare(`
        INSERT OR IGNORE INTO event_coordinators (id, event_id, user_id, usn, role, assigned_by)
        VALUES
        ('coord_kala_lead', 'evt_kala_utsav_2026', ?, ?, 'Cultural Lead Coordinator', ?),
        ('coord_sports_lead', 'evt_premier_league_2026', ?, ?, 'Sports Lead Coordinator', ?)
      `).run(studentUser.id, studentUser.usn, createdBy, studentUser.id, studentUser.usn, createdBy);
    }
  } catch (err: any) {
    console.error('Note on sample glimpse events:', err);
  }
}

// Allow direct execution
if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('migrate')) {
  runMigrations();
}
