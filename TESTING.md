# COSMOSPHERE Testing Strategy & Verification Report

## 1. Testing Philosophy
COSMOSPHERE uses automated testing to ensure all security invariants, concurrent capacity limits, and core user flows operate flawlessly.

---

## 2. Test Execution Summary

**Execution Command:** `npm test`  
**Framework:** Vitest v3.2.7  
**Runtime:** Node.js v24.16.0 on Windows (x64)  
**Database Driver:** Node.js Native SQLite (`DatabaseSync` from `node:sqlite`)  
**Result:** **19 Passed | 0 Failed (4 Test Suites, 100% Passing)**

```
 Test Files  4 passed (4)
      Tests  19 passed (19)
   Duration  7.88s

✓ tests/auth.test.ts (6 tests)
  ✓ Health check endpoint returns healthy status and institution branding
  ✓ Login succeeds with valid seed credentials
  ✓ Login fails with invalid password
  ✓ Student registration normalizes USN and assigns student role
  ✓ Unauthenticated user cannot access protected admin routes
  ✓ Student cannot access super admin role management

✓ tests/publications.test.ts (6 tests)
  ✓ Public user can only see published magazine issues
  ✓ Editor can view all issues including drafts
  ✓ Downloading magazine issue increments download count atomically
  ✓ Article search and category filters function accurately
  ✓ Draft article is not visible to public unauthenticated users
  ✓ Student cannot publish a magazine issue directly

✓ tests/events.test.ts (4 tests)
  ✓ Coordinator can create a new departmental event
  ✓ Rejects registration when semester is not eligible
  ✓ Prevents duplicate registration by the same USN
  ✓ Concurrently enforces tight capacity limits without overselling (Atomic Race-Condition Lock)

✓ tests/admin.test.ts (3 tests)
  ✓ Super Admin can fetch complete departmental statistics
  ✓ Super Admin can assign new roles and creates immutable audit record
  ✓ Super Admin can read the audit log history
```

---

## 3. Critical Verification Invariants Tested

### 3.1 Concurrency & Capacity Invariant
- **Setup:** Event configured with a maximum capacity of exactly 3 seats.
- **Stress:** 8 distinct student identities simultaneously fired parallel registration requests.
- **Outcome:** Exactly 3 requests received `201 Created` confirmations; the remaining 5 received `422 Unprocessable Entity` ("Event is fully booked. Maximum capacity has been reached."). The database `current_count` verified at exactly 3.

### 3.2 Duplicate Registration Invariant
- **Setup:** Student with USN `4JN22CS012` registered for `evt_hacksprint_2026`.
- **Stress:** Second registration attempt submitted for the same event and USN.
- **Outcome:** Rejected with `409 Conflict` ("Student with USN 4JN22CS012 is already registered for this event.").

### 3.3 Authorization Boundary Invariant
- **Setup:** Student token used to invoke `/api/v1/admin/users` and `/api/v1/issues` (creation).
- **Outcome:** Both requests rejected with `403 Forbidden`.
- **Audit Verification:** When a Super Admin updates user roles, an immutable record is verified in `audit_logs` tracking `actor_email`, `action = 'USER_ROLES_MODIFIED'`, and diff details.

---

## 4. Production Build Verification
Both client and server production builds completed with 0 errors:
- Server TypeScript compilation (`tsc`): Succeeded.
- Client React + Vite build (`vite build`): Succeeded (`dist/index.html`, `dist/assets/index-*.js`, `dist/assets/index-*.css`).
