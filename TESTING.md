# COSMOSPHERE Testing Strategy & Verification Report

## 1. Testing Philosophy
COSMOSPHERE uses automated testing to ensure all security invariants, concurrent capacity limits, and core user flows operate flawlessly.

---

## 2. Test Execution Summary

**Execution Command:** `npm test`  
**Framework:** Vitest v3.2.7  
**Runtime:** Node.js v24.16.0 on Windows (x64)  
**Database Driver:** Node.js Native SQLite (`DatabaseSync` from `node:sqlite`)  
**Result:** **28 Passed | 0 Failed (4 Test Suites, 100% Passing)**

```
 Test Files  4 passed (4)
      Tests  28 passed (28)
   Duration  7.51s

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
  ✓ Concurrently enforces tight capacity limits without overselling (Atomic Race-Condition Lock)
  ✓ Cancellation correctly decrements event count and rejects repeated cancellation
  ✓ Re-registration succeeds after cancellation and reactivates the seat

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

### 3.2 Duplicate Registration & Reactivation Invariant
- **Setup:** Student with USN `4JN22CS012` registered for `evt_hacksprint_2026`.
- **Duplicate Check:** Second registration attempt rejected with `409 Conflict`.
- **Cancellation & Reactivation:** Student cancels registration (event count drops by 1). Attempting to cancel again returns `400 Bad Request`. Re-registering with the same USN successfully reactivates the seat and increments event count by 1.

### 3.3 Authorization Boundary & Admin Lockout Invariants
- **Dev Login Production Defense:** Gated behind `config.disableDevAuth`. In production, returns `403 Forbidden`.
- **Privilege Protection:** Prevents non-super-admins from stripping `super_admin` from any user.
- **Lockout Prevention:** Prevents revoking the role from the last active Super Admin.

### 3.4 PDF Security & Real Document Delivery Invariant
- **Draft Protection:** Requests to download or stream draft issue PDFs without editor credentials return `403 Forbidden`.
- **Real PDF Delivery:** Validated that `GET /api/v1/issues/:id/file` delivers authentic `application/pdf` headers and valid `%PDF-1.4 ... %%EOF` byte structure.
