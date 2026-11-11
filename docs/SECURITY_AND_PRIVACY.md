# Security Architecture & Data Privacy Controls

This document outlines the defensive engineering, cryptographic controls, and privacy safeguards implemented in COSMOSPHERE.

---

## 1. Anti-Abuse & Rate Limiting Controls

To defend against automated brute-force attacks, credential stuffing, and denial-of-service attempts, COSMOSPHERE implements an in-memory, sliding-window token bucket rate limiter:

### A. Strict Authentication Limiter
- **Target Endpoints**:
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/request-otp`
  - `POST /api/v1/auth/verify-otp`
  - `POST /api/v1/auth/reset-password`
- **Threshold**: **15 requests per minute** per client IP.
- **Action on Breach**: Returns HTTP `429 Too Many Requests` with a descriptive retry-after header.

### B. Global API Limiter
- **Target Endpoints**: All routes under `/api/v1/*`.
- **Threshold**: **180 requests per minute** per client IP.
- **Memory Safety**: Token buckets are automatically garbage-collected every 5 minutes using unreferenced timers, preventing server memory leaks over months of continuous execution.

---

## 2. Student Data Privacy & PII Protection

Institutional compliance requires that students' sensitive personal information is not exposed to the public internet:

### Publicly Accessible Endpoints:
- Articles, Hall of Fame, and Event Rosters expose **only**:
  - Student Full Name
  - USN (University Seat Number)
  - Current Semester & Section
- **Excluded**: Personal email addresses and personal phone numbers are **never included** in public endpoint responses.

### Authenticated & Role-Gated Endpoints:
- A student can only view their own personal email and phone number in their `/student` dashboard.
- Only the **Head of Department** and authorized **Cosmos Faculty Coordinators** can inspect scholar contact details in the administrative dashboard for institutional communications.

---

## 3. Anti-Proxy Attendance & Replay Protection

To prevent students from sharing attendance QR codes with friends outside the venue:
1. **Short-Lived Signed Nonce**: The coordinator's screen generates an attendance token rotated every 15–30 seconds.
2. **Geofence Enforcement**: When a student scans, their device submits GPS coordinates. The server verifies that the distance between the student and the venue coordinates is under **100 meters** using the Haversine formula:
   $$\text{distance} = 2R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$
3. **One-Time Atomic Consumption**: Once recorded, the attendance status is committed atomically in `attendance_logs`. Duplicate submissions within the same event are rejected or acknowledged idempotently.

---

## 4. HTTP Headers & Browser Protections

The backend server sets strict HTTP response headers on every response:
- `X-Content-Type-Options: nosniff` (Prevents MIME-type confusion attacks).
- `X-Frame-Options: DENY` (Prevents clickjacking and framing).
- `X-XSS-Protection: 1; mode=block` (Enforces legacy browser XSS filtering).
- `Referrer-Policy: strict-origin-when-cross-origin` (Protects referrer token leakage).
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)` (Restricts sensitive browser hardware access to authorized origins).

---

## 5. SQL Injection & Database Concurrency Defenses

1. **100% Prepared Statements**: All queries in `server/src/db` and route handlers use parameterized SQL prepared statements via `better-sqlite3`. String concatenation is strictly prohibited.
2. **Atomic Race-Condition Locking**: Event capacity reservations and seat allocations execute inside `BEGIN IMMEDIATE` transaction blocks. If two students register for the last remaining seat at the exact same millisecond, the database engine enforces serialization, guaranteeing that capacity limits are never breached.
