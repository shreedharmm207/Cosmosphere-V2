# COSMOSPHERE Security & Access Control Guide

## 1. Security Architecture
COSMOSPHERE is engineered with defense-in-depth across the application lifecycle.

1. **Server-Enforced Authorization:**
   Client-side role hints only control visual menu rendering. Every backend endpoint checks JWT authenticity and invokes `requirePermission(...)` middleware before executing domain logic.

2. **Least Privilege Principles:**
   Roles are constructed from granular permissions rather than coarse-grained boolean flags.
   - `super_admin`: Full system recovery, role provisioning, audit trail review.
   - `admin`: Departmental operations, content approval, user management.
   - `faculty_coordinator`: Event creation, registration review, attendee exports.
   - `editor`: Issue creation, article review, publication toggling.
   - `student`: Profile management, article submission (drafts), event registration.
   - `guest`: Read-only access to published issues, articles, and public events.

3. **Input Sanitization & Injection Prevention:**
   - Database operations use parameterized queries exclusively. Zero raw string concatenation into SQL statements.
   - User-supplied slugs, identifiers, and query filters are validated with strict regex patterns and length limits.

4. **Authentication & Session Protection:**
   - Password hashing uses bcrypt / argon2 with standard work factors.
   - JWT tokens signed with SHA-256 HMAC (`JWT_SECRET`) with configurable expiry.
   - Bearer token authentication over TLS/HTTPS.
   - Sensitive credentials strictly isolated from git via `.env`.

5. **Concurrency & Race Condition Defenses:**
   - Event registration uses database-level transactional locks (`BEGIN IMMEDIATE` in SQLite) to inspect current registration count and atomic increments.
   - Unique constraints on `(event_id, usn)` prevent double-registration even under parallel requests.

6. **Institutional Continuity & Handover Protection:**
   - Super Admin accounts can be transferred or recovered through a documented CLI maintenance script (`npm run admin:create` / `npm run admin:recover`) without code modifications.
   - Every administrative role assignment or revocation writes an immutable audit record to `audit_logs` tracking the actor, target, timestamp, and IP address.

7. **Data Privacy & Threat Protections:**
   - Sensitive personal information (phone numbers, email addresses, passwords) is never exposed on public API endpoints.
   - Event registration attendee lists are restricted strictly to authorized coordinators and administrators.
   - For complete details on in-memory sliding-window rate limiting, geofenced anti-proxy attendance verification, and HTTP security headers, see [docs/SECURITY_AND_PRIVACY.md](file:///d:/Cosmosphere/docs/SECURITY_AND_PRIVACY.md).
