# COSMOSPHERE Database Specification & Schema

## 1. Design Principles
1. **Relational Rigor:** Foreign keys enabled (`PRAGMA foreign_keys = ON`), non-null constraints, default timestamps.
2. **Explicit Data Integrity:** Uniqueness constraints on natural keys (e.g. `usn`, `email`, `(event_id, usn)`, `(volume, issue_number)`).
3. **Atomic Operations:** Concurrency-safe transactions (`BEGIN IMMEDIATE`) for capacity-bound operations.
4. **Audit Trail:** Dedicated audit table logging mutating administrative actions with timestamp, user ID, action name, entity, and diff metadata.
5. **Portability:** ANSI SQL compatible, directly runnable on SQLite (local/self-hosted) or Cloudflare D1.

---

## 2. Entity-Relationship Diagram (Release 1)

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
| is_active        |
| created_at       |
+--------+---------+
         |
         | 1
         |
         +--------------------------------+
         |                                |
         | *                              | *
+--------v---------+             +--------v-----------+
|     articles     |             | event_registrations|
+------------------+             +--------------------+
| id (PK)          |             | id (PK)            |
| title            |             | event_id (FK)      |
| slug (UQ)        |             | user_id (FK, opt)  |
| excerpt          |             | student_name       |
| content          |             | usn                |
| author_id (FK)   |             | email              |
| author_name      |             | department         |
| author_role      |             | semester           |
| category         |             | section            |
| tags (JSON)      |             | phone              |
| issue_id (FK,opt)|             | status             |
| status           |             | registration_ref   |
| views_count      |             | created_at         |
| published_at     |             +---------^----------+
+--------+---------+                       |
         | *                               | *
         |                                 |
+--------v---------+             +---------+----------+
|  magazine_issues |             |       events       |
+------------------+             +--------------------+
| id (PK)          |             | id (PK)            |
| volume           |             | title              |
| issue_number     |             | slug (UQ)          |
| title            |             | category           |
| academic_year    |             | description        |
| theme            |             | banner_url         |
| cover_image_url  |             | venue              |
| pdf_url          |             | start_time         |
| status           |             | end_time           |
| download_count   |             | registration_close |
| published_at     |             | max_capacity       |
+------------------+             | current_count      |
                                 | eligible_branches  |
                                 | eligible_semesters |
                                 | status             |
                                 | created_by (FK)    |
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
    usn TEXT UNIQUE, -- University Seat Number (e.g., 4JN22CS001), normalized uppercase
    department TEXT DEFAULT 'CSE',
    semester INTEGER,
    section TEXT,
    phone TEXT,
    avatar_url TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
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
    status TEXT NOT NULL DEFAULT 'confirmed', -- 'confirmed', 'waitlisted', 'cancelled', 'attended'
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (event_id, usn) -- Critical: guarantees single registration per USN per event
);

-- 8. AUDIT LOGS (Immutable record of administrative operations)
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL, -- e.g. 'ROLE_ASSIGNED', 'ISSUE_PUBLISHED', 'EVENT_CANCELLED'
    entity_type TEXT NOT NULL, -- 'user', 'role', 'issue', 'article', 'event', 'setting'
    entity_id TEXT,
    details TEXT, -- JSON formatted diff or details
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
```
