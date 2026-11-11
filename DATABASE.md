# COSMOSPHERE Database Specification & Schema

## 1. Design Principles
1. **Relational Rigor:** Foreign keys enabled (`PRAGMA foreign_keys = ON`), non-null constraints, default timestamps.
2. **Explicit Data Integrity:** Uniqueness constraints on natural keys (e.g. `usn`, `email`, `(event_id, usn)`, `(volume, issue_number)`, `certificate_ref`, `transaction_ref`).
3. **Atomic Operations:** Concurrency-safe transactions (`BEGIN IMMEDIATE`) for capacity-bound operations, payment reconciliation, and certificate awards.
4. **Zero-Cost Local Persistence:** Uses zero-cost local database storage and streaming endpoints (`documents`) without external recurring cloud storage dependencies.
5. **Audit Trail:** Dedicated audit table logging mutating administrative and financial actions with timestamp, actor ID, action name, entity, and diff metadata.
6. **Portability:** ANSI SQL compatible, directly runnable on SQLite (local/self-hosted node:sqlite) or Cloudflare D1.

---

## 2. Entity-Relationship Diagram

```
+------------------+         +--------------------+         +--------------------+
|      users       |1       *|     user_roles     |*       1|       roles        |
+------------------+---------+--------------------+---------+--------------------+
| id (PK)          |         | user_id (FK)       |         | id (PK)            |
| email (UQ)       |         | role_id (FK)       |         | name (UQ)          |
| password_hash    |         | assigned_by (FK)   |         | description        |
| full_name        |         | created_at         |         | permissions (JSON) |
| usn (UQ, opt)    |         +--------------------+         +--------------------+
| department       |
| semester         |
| section          |
| phone            |
| bio              |
| is_active        |
| is_first_login   |
| otp_code         |
+--------+---------+
         |
         | 1
         +-------------------------------------------------------+
         |                               |                       |
         | *                             | *                     | *
+--------v---------+            +--------v-----------+  +--------v-----------+
|     articles     |            | event_registrations|  | event_coordinators |
+------------------+            +--------------------+  +--------------------+
| id (PK)          |            | id (PK)            |  | id (PK)            |
| title            |            | event_id (FK)      |  | event_id (FK)      |
| slug (UQ)        |            | user_id (FK, opt)  |  | user_id (FK)       |
| excerpt          |            | student_name       |  | usn                |
| content          |            | usn                |  | role               |
| author_id (FK)   |            | email              |  | assigned_by (FK)   |
| issue_id (FK,opt)|            | department         |  +---------^----------+
| status           |            | semester           |            |
+--------+---------+            | section            |            | *
         | *                    | phone              |            |
         |                      | status             |            |
+--------v---------+            | registration_ref   |            |
|  magazine_issues |            | attended           |            |
+------------------+            | attended_at        |            |
| id (PK)          |            | verified_by (FK)   |            |
| volume           |            +--------+-----------+            |
| issue_number     |                     | 1                      |
| title            |                     |                        |
| academic_year    |                     | *                      |
| cover_image_url  |            +--------v-----------+            |
| pdf_url          |            |   event_payments   |            |
| status           |            +--------------------+            |
+------------------+            | id (PK)            |            |
                                | registration_id(FK)|            |
                                | event_id (FK)      |            |
                                | user_id (FK, opt)  |            |
                                | amount (paise)     |            |
                                | target_upi_id      |            |
                                | payment_status     |            |
                                | transaction_ref(UQ)|            |
                                | proof_doc_id (FK)  |            |
                                | rejection_reason   |            |
                                | verified_by (FK)   |            |
                                +--------+-----------+            |
                                         | *                      |
                                         |                        |
                                         | 1                      |
                                +--------v-----------+            |
                                |     documents      |            |
                                +--------------------+            |
                                | id (PK)            |            |
                                | user_id (FK, opt)  |            |
                                | filename           |            |
                                | file_path          |            |
                                | mime_type          |            |
                                | size_bytes         |            |
                                +--------------------+            |
                                                                  |
                                +--------------------+            |
                                |       events       |1           |
                                +--------------------+------------+
                                | id (PK)            |
                                | title              |
                                | slug (UQ)          |
                                | category           |
                                | description        |
                                | venue              |
                                | start_time         |
                                | end_time           |
                                | registration_close |
                                | max_capacity       |
                                | current_count      |
                                | is_paid (0/1)      |
                                | fee_amount (paise) |
                                | coordinator_upi_id |
                                | coordinator_upi_name|
                                | upi_locked (0/1)   |
                                | event_gallery(JSON)|
                                | proposed_by (FK)   |
                                | approval_status    |
                                | post_event_report  |
                                +--------------------+
```

---

## 3. Table Definitions (DDL)

```sql
PRAGMA foreign_keys = ON;

-- 1. USERS
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    full_name TEXT NOT NULL,
    usn TEXT UNIQUE, -- University Seat Number (e.g. 4JN22CS001), normalized uppercase
    department TEXT DEFAULT 'CSE',
    semester INTEGER,
    section TEXT,
    phone TEXT,
    avatar_url TEXT,
    bio TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    is_first_login_completed INTEGER NOT NULL DEFAULT 1,
    otp_code TEXT,
    otp_expires_at TEXT,
    auth_provider TEXT NOT NULL DEFAULT 'local', -- 'local' or 'google'
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. ROLES
CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    description TEXT NOT NULL,
    permissions TEXT NOT NULL -- JSON array of granted permission keys
);

-- 3. USER ROLES (junction)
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
    academic_year TEXT NOT NULL, -- e.g. '2025-2026'
    theme TEXT,
    editorial_note TEXT,
    cover_image_url TEXT NOT NULL,
    pdf_url TEXT NOT NULL,
    gdrive_url TEXT, -- Direct Google Drive URL for original PDF
    pdf_size_bytes INTEGER DEFAULT 0,
    download_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'published', 'archived'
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
    content TEXT NOT NULL, -- Rich Markdown or HTML
    category TEXT NOT NULL, -- 'Technical', 'Research', 'Creative', 'Campus Life', 'Alumni Spotlight', 'Editorial'
    tags TEXT, -- JSON array of strings
    author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL,
    author_role TEXT NOT NULL DEFAULT 'Student Contributor',
    cover_image_url TEXT,
    read_time_minutes INTEGER DEFAULT 5,
    views_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'in_review', 'published', 'archived'
    published_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 6. EVENTS (COSMOS & CSE Dept)
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL, -- 'Workshop', 'Hackathon', 'Seminar', 'Technical Fest', 'Contest', 'Guest Lecture'
    description TEXT NOT NULL,
    banner_url TEXT,
    venue TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    registration_deadline TEXT NOT NULL,
    max_capacity INTEGER NOT NULL DEFAULT 100,
    current_count INTEGER NOT NULL DEFAULT 0,
    eligible_branches TEXT DEFAULT '["CSE", "ISE", "AIML", "ECE", "ALL"]', -- JSON array
    eligible_semesters TEXT DEFAULT '[1,2,3,4,5,6,7,8]', -- JSON array
    is_registration_open INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'upcoming', -- 'upcoming', 'ongoing', 'completed', 'cancelled'
    created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    
    -- Student Proposal & Lifecycle Metadata
    proposed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    approval_status TEXT NOT NULL DEFAULT 'approved', -- 'pending_faculty_approval', 'approved', 'rejected'
    rejection_reason TEXT,
    event_type TEXT DEFAULT 'Technical',
    participant_details TEXT,
    documentation_format TEXT,
    event_mode TEXT DEFAULT 'Offline',
    prizes_rewards TEXT,
    reminder_timing TEXT DEFAULT '1 day before',
    poster_url TEXT,
    promotional_text TEXT,
    report_template TEXT,
    post_event_report TEXT,
    report_status TEXT DEFAULT 'draft',
    certificate_template_url TEXT,
    auto_issue_certificates INTEGER NOT NULL DEFAULT 1,

    -- Paid Event & UPI Configuration Subsystem
    is_paid INTEGER NOT NULL DEFAULT 0, -- 0 = Free, 1 = Paid
    fee_amount INTEGER NOT NULL DEFAULT 0, -- Fee in paise (e.g. 15000 = ₹150.00)
    coordinator_upi_id TEXT, -- e.g. coordinator@oksbi
    coordinator_upi_name TEXT, -- Payee display name
    upi_configured_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    upi_locked INTEGER NOT NULL DEFAULT 0, -- Locks VPA/fee modifications once registrations/payments occur
    event_gallery TEXT DEFAULT '[]', -- JSON array of retrospective photo objects

    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 7. EVENT REGISTRATIONS
CREATE TABLE IF NOT EXISTS event_registrations (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    registration_ref TEXT UNIQUE NOT NULL, -- e.g. 'REG-CSM-98432'
    student_name TEXT NOT NULL,
    usn TEXT NOT NULL,
    email TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'CSE',
    semester INTEGER NOT NULL,
    section TEXT NOT NULL,
    phone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'confirmed', -- 'confirmed', 'pending_payment', 'waitlisted', 'cancelled', 'attended'
    attended INTEGER NOT NULL DEFAULT 0,
    attended_at TEXT,
    verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (event_id, usn) -- Critical: guarantees single registration per USN per event
);

-- 8. EVENT COORDINATORS (Role delegation by USN)
CREATE TABLE IF NOT EXISTS event_coordinators (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    usn TEXT,
    role TEXT NOT NULL DEFAULT 'student_coordinator',
    assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (event_id, user_id)
);

-- 9. DOCUMENTS & PROOF ARTIFACTS (Zero-cost local file/image repository)
CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 10. EVENT PAYMENTS & UPI RECONCILIATION
CREATE TABLE IF NOT EXISTS event_payments (
    id TEXT PRIMARY KEY,
    registration_id TEXT NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    amount INTEGER NOT NULL DEFAULT 0, -- Amount in paise
    target_upi_id TEXT NOT NULL,
    payment_status TEXT NOT NULL CHECK(payment_status IN ('PENDING', 'UNDER_REVIEW', 'CONFIRMED', 'REJECTED')),
    transaction_ref TEXT, -- 12-digit numeric Bank Reference / UTR Number
    proof_doc_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
    rejection_reason TEXT,
    verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    verified_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 11. BADGES & GAMIFIED PARTICIPATION REWARDS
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

-- 12. VERIFIABLE CERTIFICATES (Participants & Winners)
CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    certificate_ref TEXT UNIQUE NOT NULL,
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_name TEXT NOT NULL,
    recipient_usn TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'participation', -- 'participation', 'merit', 'winner', 'runner_up'
    title TEXT NOT NULL,
    description TEXT,
    issued_at TEXT NOT NULL DEFAULT (datetime('now')),
    issued_by TEXT REFERENCES users(id) ON DELETE SET NULL
);

-- 13. ACHIEVEMENTS & HIGHLIGHTS (Public Wall / Extracted from Magazine)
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
    status TEXT NOT NULL DEFAULT 'approved',
    approved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 14. NOTIFICATIONS & TIMELY BROADCASTS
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

-- 15. AUDIT LOGS (Immutable record of administrative & financial operations)
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL, -- e.g. 'PAYMENT_CONFIRMED', 'ROLE_ASSIGNED', 'EVENT_APPROVED'
    entity_type TEXT NOT NULL, -- 'user', 'role', 'event', 'event_payments', 'article', 'setting'
    entity_id TEXT,
    details TEXT, -- JSON formatted diff or details
    ip_address TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 16. PLATFORM SETTINGS
CREATE TABLE IF NOT EXISTS platform_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT,
    updated_by TEXT REFERENCES users(id),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

---

## 4. Key Indexes

```sql
CREATE INDEX IF NOT EXISTS idx_articles_status_published ON articles(status, published_at);
CREATE INDEX IF NOT EXISTS idx_articles_issue_id ON articles(issue_id);
CREATE INDEX IF NOT EXISTS idx_events_status_start ON events(status, start_time);
CREATE INDEX IF NOT EXISTS idx_registrations_event ON event_registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_registrations_usn ON event_registrations(usn);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_certificates_ref ON certificates(certificate_ref);
CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_user ON user_badges(user_id);

-- Payment & Reconciliation Indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_tx_ref ON event_payments(transaction_ref) WHERE transaction_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payments_event_status ON event_payments(event_id, payment_status);
```
