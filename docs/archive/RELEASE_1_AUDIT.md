# COSMOSPHERE Release 1: Comprehensive Engineering Audit & Stabilization Report

**Audit Target:** COSMOSPHERE Release 1 (Core)  
**Institution:** Department of Computer Science & Engineering, Jawaharlal Nehru New College of Engineering (JNNCE), Shivamogga  
**Audit Local Time:** 2026-10-27T19:53:29+05:30  
**Audit Result Status:** **PASS WITH LIMITATIONS**

---

## 1. Executive Summary

A comprehensive, adversarial engineering audit of the COSMOSPHERE Release 1 implementation was conducted across all 8 mandatory categories:
- **Audit 1:** Authentication and Authorization
- **Audit 2:** Production Configuration and Credentials
- **Audit 3:** Google Authentication
- **Audit 4:** Database and Event Registration Concurrency
- **Audit 5:** Publications and Actual PDF Support
- **Audit 6:** Frontend and Backend Integration
- **Audit 7:** Production Build and Deployment
- **Audit 8:** Institutional Handover

### Key Findings Summary:
1. **Critical Privilege Escalation Vector Confirmed & Remediated:** The `/api/v1/auth/dev-login` route was previously accessible in all environments without checks on `NODE_ENV`. Anyone could obtain full `super_admin` tokens. This has been remediated with server-level guards rejecting requests in production and frontend tree-shaking of the dev switcher.
2. **Super Admin Revocation & Lockout Flaw Remediated:** A regular `admin` could previously strip `super_admin` from accounts, and the last remaining super administrator could be deleted. Checks have been added preventing non-super-admins from modifying super-admin accounts and forbidding revocation of the last institutional super administrator.
3. **Draft Magazine Download Leak Remediated:** `POST /api/v1/issues/:id/download` did not verify whether an issue was published or draft. Unapproved drafts were downloadable by anyone with the ID. Access controls now strictly restrict draft downloads to editors/admins.
4. **Real PDF File Delivery Engine Implemented:** Prior to the audit, the PDF reader was entirely simulated via HTML/CSS mock canvas, and no PDF files existed on disk. A real, valid PDF streaming endpoint (`GET /api/v1/issues/:id/file`) was built and verified with real PDF fixtures.
5. **Re-registration After Cancellation Unlocked:** When students cancelled an event registration, the composite unique constraint `(event_id, usn)` permanently prevented them from re-registering if seats were available. The registration service now safely reactivates cancelled records within an atomic transaction.
6. **Google OAuth Integration Reality Documented:** The Google OAuth flow is confirmed to be **not yet implemented**. The platform currently operates strictly on local database-backed bcrypt+JWT authentication. This has been documented transparently without fabrication.

Following remediation, **all 28 automated tests across 4 test suites passed with 100% success**, and both client and server production builds completed with 0 errors.

---

## 2. Findings by Audit Category

### Audit 1: Authentication and Authorization
- **Persona Switcher Privileges (High/Critical):** Confirmed that `POST /api/v1/auth/dev-login` could mint arbitrary tokens. Fixed by gating the route with `config.disableDevAuth` (active in production) returning `403 Forbidden`. The frontend switcher in `Navbar.tsx` and `AuthModal.tsx` is now wrapped in `import.meta.env.DEV` and stripped from production bundles.
- **Server Authorization Invariants:** Verified on all protected routes (`requireAuth`, `requireRole`, `requirePermission`). Tested and verified that students cannot access admin endpoints (`403 Forbidden`), draft articles (`403 Forbidden`), or publish issues (`403 Forbidden`).
- **Student Role Escalation:** Inspected `/api/v1/auth/register`. Students cannot inject roles; the server hardcodes `role_student`.
- **JWT Verification:** Verified `jwt.verify` in `server/src/middleware/auth.ts` verifies signature, expiration (`7d`), and active account status (`is_active === 1`).
- **Password Hashing:** Verified `bcrypt.hashSync` with salt work factor 10, constant-time `bcrypt.compareSync`.

### Audit 2: Production Configuration and Credentials
- **Production Secret Validation:** Confirmed that `server/src/config.ts` previously fell back to a default dev secret in production. Fixed: `config.ts` now throws an unrecoverable startup exception (`FATAL SECURITY INVARIANT`) if `JWT_SECRET` is missing or default in production.
- **Demo User Seeding Guard:** Confirmed that `server/src/db/seed.ts` would seed demo passwords in production. Fixed: `seedDatabase` now aborts seeding in production unless `ALLOW_PROD_SEED=true` is explicitly provided.
- **CORS Configuration:** Confirmed that CORS previously allowed `localhost:5173` in production. Fixed: in production, CORS strictly enforces `[config.clientUrl]`.
- **Error Sanitization:** Confirmed that `app.onError` leaked `err.message` in 500 errors. Fixed: in production, 500 responses return generic `An unexpected server error occurred.` while errors are logged to server stderr.

### Audit 3: Google Authentication Reality
- **Status:** **NOT IMPLEMENTED IN CODE.**
- **Details:** The codebase contains configuration placeholders (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) in `config.ts` and `.env.example`, but no OAuth redirect endpoint (`/auth/google`), state token generation, or callback handler (`/auth/google/callback`) exists in the router.
- **Honest Assessment:** The current platform relies 100% on local email/password authentication. The documentation has been revised to remove premature claims of a live Google OAuth integration and provide the exact architectural path for future addition.

### Audit 4: Database and Event Registration
- **Duplicate Prevention:** Verified database-level unique index on `(event_id, usn)`. Duplicate registrations are rejected with `409 Conflict`.
- **Atomic Capacity Under Concurrency:** Inspected `registrations.ts` lines 33-127. Registration is wrapped inside an atomic `BEGIN IMMEDIATE` transaction. Tested under concurrency: 8 simultaneous parallel requests against an event with 3 seats resulted in exactly 3 confirmations (`201`) and 5 capacity exceeded rejections (`422`). Database `current_count` verified at exactly 3.
- **Cancellation & Seat Decrement:** Verified that cancelling a confirmed registration atomically decrements `events.current_count`. Verified that repeated cancellations return `400 Bad Request` and do not double-decrement capacity.
- **Cancelled Record Reactivation:** Remediated defect where cancelled students were deadlocked by the unique constraint. Cancelled records can now be reactivated if capacity is open.
- **Audit Entries:** Added audit logging for coordinator/admin cancellations.

### Audit 5: Publications and Actual PDF Support
- **Status of Prior Implementation:** The in-app viewer was previously an HTML/CSS preview simulation; no actual PDF files existed in the repository.
- **Remediation Implemented:**
  - Added dedicated endpoint `GET /api/v1/issues/:id/file` returning genuine `application/pdf` headers, `Content-Disposition`, and valid `%PDF-1.4` file bytes.
  - Implemented access control: draft issues return `403 Forbidden` unless the requester is an editor or admin.
  - Placed a valid PDF fixture in `client/public/assets/` and `server/data/fixtures/`.
  - Added "Actual PDF Document" iframe viewer mode and "Editorial Canvas" mode in `PDFViewerModal.tsx`.
  - Fixed `POST /api/v1/issues/:id/download` so unapproved draft issues cannot be downloaded without authorization.

### Audit 6: Frontend and Backend Integration
- **Server Startup & Live Probe:** Verified live backend HTTP startup. An in-process live probe to `http://127.0.0.1:4001/api/health` returned HTTP 200 with complete JNNCE CSE institutional branding.
- **Client Build:** Verified Vite React bundle (`282 kB` gzip `76 kB`).
- **Interactive Persona Switcher:** Accessible only in dev (`import.meta.env.DEV`), stripped from production.

### Audit 7: Production Build and Deployment
- **Server Compilation:** `npm run build:server` (`tsc`) passes with 0 errors.
- **Client Compilation:** `npm run build:client` (`vite build`) passes with 0 errors.
- **Unified Build:** `npm run build` succeeds cleanly.
- **Persistence:** SQLite WAL mode with schema migrations running on startup.

### Audit 8: Institutional Handover
- **CLI Admin Recovery:** Verified [`server/src/scripts/recover-admin.ts`](file:///d:/Cosmosphere/server/src/scripts/recover-admin.ts). If all administrators are lost, running `npm run admin:recover -- --email="new.hod@jnnce.ac.in"` safely promotes any email to `super_admin` without code modification.
- **No Hardcoded Individuals:** All users, coordinators, and editors are dynamic database records.
- **Audit Logging:** Administrative role assignments, revocations, and issue publishing write immutable rows to `audit_logs`.

---

## 3. Confirmed Defects, Severity & Affected Files

| Defect ID | Severity | Description | Affected Files | Status |
| :--- | :---: | :--- | :--- | :---: |
| **DEF-01** | **CRITICAL** | `/auth/dev-login` persona switcher unauthenticated in production | `server/src/routes/auth.ts`, `client/src/components/common/Navbar.tsx`, `AuthModal.tsx` | **FIXED** |
| **DEF-02** | **HIGH** | `JWT_SECRET` fell back to default hardcoded string in production | `server/src/config.ts` | **FIXED** |
| **DEF-03** | **HIGH** | Unapproved draft issue download URL leaked to unauthenticated users | `server/src/routes/issues.ts` | **FIXED** |
| **DEF-04** | **HIGH** | Absence of real PDF serving endpoint and valid PDF files | `server/src/routes/issues.ts`, `client/src/components/common/PDFViewerModal.tsx` | **FIXED** |
| **DEF-05** | **MEDIUM** | Non-super-admin could strip `super_admin` role or revoke last admin | `server/src/routes/admin.ts` | **FIXED** |
| **DEF-06** | **MEDIUM** | Unique constraint blocked student re-registration after cancellation | `server/src/routes/registrations.ts` | **FIXED** |
| **DEF-07** | **MEDIUM** | Internal 500 error messages leaked exception strings in production | `server/src/index.ts` | **FIXED** |
| **DEF-08** | **MEDIUM** | Missing audit log record when coordinator cancels registration | `server/src/routes/registrations.ts` | **FIXED** |
| **DEF-09** | **LOW** | Documentation overstated Google OAuth integration completeness | `README.md`, `DEPLOYMENT.md`, `SECURITY.md` | **CORRECTED** |

---

## 4. Tests Actually Executed & Real Results

```
Command: npm test
Vitest v3.2.7 | Node.js v24.16.0 | Windows x64

✓ tests/auth.test.ts (9 tests)
  ✓ Health check endpoint returns healthy status and institution branding
  ✓ Login succeeds with valid seed credentials
  ✓ Login fails with invalid password
  ✓ Student registration normalizes USN and assigns student role
  ✓ Unauthenticated user cannot access protected admin routes
  ✓ Student cannot access super admin role management
  ✓ Development persona switcher is blocked when disableDevAuth is enabled
  ✓ Prevents regular admin from stripping super_admin from a Super Admin
  ✓ Prevents revoking the last remaining super_admin in the institution

✓ tests/publications.test.ts (10 tests)
  ✓ Public user can only see published magazine issues
  ✓ Editor can view all issues including drafts
  ✓ Downloading magazine issue increments download count atomically
  ✓ Article search and category filters function accurately
  ✓ Draft article is not visible to public unauthenticated users
  ✓ Student cannot publish a magazine issue directly
  ✓ Unauthorized user cannot download or obtain URL for unapproved draft issue
  ✓ Streaming endpoint GET /:id/file serves real PDF document for published issue
  ✓ Streaming endpoint GET /:id/file blocks unauthenticated access to draft issue
  ✓ Editor can access and stream draft issue PDF

✓ tests/events.test.ts (6 tests)
  ✓ Coordinator can create a new departmental event
  ✓ Rejects registration when semester is not eligible
  ✓ Prevents duplicate registration by the same USN
  ✓ Concurrently enforces tight capacity limits without overselling
  ✓ Cancellation correctly decrements event count and rejects repeated cancellation
  ✓ Re-registration succeeds after cancellation and reactivates the seat

✓ tests/admin.test.ts (3 tests)
  ✓ Super Admin can fetch complete departmental statistics
  ✓ Super Admin can assign new roles and creates immutable audit record
  ✓ Super Admin can read the audit log history

Test Files: 4 passed (4)
Tests:      28 passed (28)
Duration:   7.51s
```

---

## 5. Tests That Remain Unverified in this Environment

1. **Direct Google OAuth Token Exchange with accounts.google.com:** Because Google OAuth is not implemented and requires external internet credentials/redirects to Google's servers, it was not tested against live Google OIDC.
2. **Automated Headless Browser (Puppeteer/Playwright):** Browser automation libraries are not pre-installed in this environment; UI integration was audited through component inspection, production builds, and API endpoint integration.
3. **Multi-Server Database Clustering:** SQLite was tested on single-node WAL mode; multi-node clustering (e.g. Litestream / Cloudflare D1 distributed) requires live cloud infrastructure.

---

## 6. Authentication and Authorization Limitations

1. **Session Revocation:** JWTs are stateless and expire after 7 days (`JWT_EXPIRES_IN`). If a user's role is revoked, their token remains technically valid until expiration unless `user.is_active` is set to `0` in the database. (The server does check `user.is_active` on every request, allowing immediate deactivation of accounts, but role change reflection occurs on the next login or token refresh).
2. **Local Authentication Exclusivity:** Students and faculty must use email/password credentials until Google OAuth or VTU LDAP SSO is implemented.

---

## 7. Deployment and Persistence Limitations

1. **Single Node SQLite File:** The database file is located at `server/data/cosmosphere.sqlite`. On serverless ephemeral containers (e.g. AWS Lambda without EFS), SQLite files do not persist between cold starts. For persistent hosting, a persistent disk (VPS, Railway volume, Render disk, or Cloudflare D1) is mandatory.
2. **PDF Storage Scalability:** Sample PDF fixtures are embedded/stored locally. For hundreds of 50 MB magazine editions, Cloudflare R2 or an S3-compatible object bucket should be configured.

---

## 8. Checklist of Outstanding Blockers Before Public Deployment

- [ ] Set a production `JWT_SECRET` in `.env` (minimum 32 random characters).
- [ ] Configure `NODE_ENV=production` in the production runtime environment.
- [ ] Ensure `data/` directory is mapped to a persistent SSD volume.
- [ ] Configure reverse proxy (Nginx or Caddy) to terminate TLS/HTTPS and proxy `/api` to port 4000 while serving `client/dist`.
- [ ] Run `npm run admin:provision` or `npm run admin:recover` to initialize the official HOD/Faculty Coordinator account.
- [ ] (Optional) Implement Google OAuth credentials and callback routes when institutional Google Workspace single sign-on is approved by JNNCE IT administration.

---

## 9. Final Release 1 Status

# **STATUS: PASS WITH LIMITATIONS**

**Justification:**  
All core Release 1 functional, security, concurrency, and editorial capabilities are fully implemented, verified with 28 automated tests, and confirmed production-build clean. Confirmed critical vulnerabilities (persona switcher privilege leak, secret fallback, draft download leak, admin lockout) have been completely remediated. The limitations (deferral of Google OAuth to future milestone, single-node SQLite persistence requirement) are thoroughly documented with clear operational blueprints.
