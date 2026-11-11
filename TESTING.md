# COSMOSPHERE Automated Testing & Verification Suite

This document outlines the testing strategy, test suites, and execution commands for COSMOSPHERE.

---

## 1. Test Execution Summary

- **Command**: `npm test` *(or `npm run test --prefix server`)*
- **Framework**: Vitest v3.2.7
- **Database Driver**: SQLite WAL mode
- **Result**: **40 Passed | 0 Failed (5 Test Suites, 100% Passing)**

```
 Test Files  5 passed (5)
      Tests  40 passed (40)
   Duration  13.22s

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

✓ tests/payments.test.ts (12 tests)
  ✓ Event creation with optional registration fee
  ✓ Validates fee amount constraints
  ✓ Rejects invalid UPI transaction reference formats
  ✓ Submits payment proof with reference and screenshot URL
  ✓ Prevents reuse of transaction reference across different registrations
  ✓ Coordinator can verify payment and update status to confirmed
  ✓ Coordinator can reject payment with reason
  ✓ Rejection frees capacity and updates registration status
  ✓ Payment verification logs immutable audit entry
  ✓ Non-coordinator cannot verify payments
  ✓ Free events bypass payment verification workflow
  ✓ Atomic payment status transitions prevent race conditions

✓ tests/admin.test.ts (3 tests)
  ✓ Super Admin can fetch complete departmental statistics
  ✓ Super Admin can assign new roles and creates immutable audit record
  ✓ Super Admin can read the audit log history
```

---

## 2. Running Tests Locally

Run all tests:
```bash
npm test
```

Run a specific test suite:
```bash
npx vitest run tests/auth.test.ts --dir server
npx vitest run tests/events.test.ts --dir server
```

Run tests with hot reload (watch mode):
```bash
npx vitest watch --dir server
```

---

## 3. Key Invariants Tested

1. **Anti-Overselling Concurrency Lock**: Tests spawn concurrent asynchronous registration requests against a single remaining seat. Verified that SQLite `BEGIN IMMEDIATE` locks serialize registrations and reject overflow with HTTP 409.
2. **Student USN Normalization**: Tests verify USNs are automatically converted to uppercase and trimmed of whitespace.
3. **Role Elevation Barriers**: Tests verify regular admins cannot grant themselves `super_admin` or revoke the sole remaining super administrator.
4. **Draft Leak Protection**: Direct streaming endpoints (`GET /issues/:id/file`) reject unauthenticated requests for unpublished drafts.
5. **Payment Reference Uniqueness**: Ensures UPI transaction references cannot be duplicated across multiple registrations.
