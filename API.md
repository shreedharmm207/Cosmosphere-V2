# COSMOSPHERE REST API Specification

All requests and responses use JSON format unless streaming binary PDF documents or CSV exports. Protected endpoints require an `Authorization: Bearer <JWT>` header.

**Base URL**: `/api/v1`  
**Rate Limits**: Strict Auth (15 req/min), Global API (180 req/min).

---

## 1. Authentication & Identity (`/auth`)

### `POST /auth/login`
Authenticate with email (or USN) and password.
- **Request Body:**
  ```json
  { "email": "hodcse@jnnce.ac.in", "password": "admin123" }
  ```
- **Response (200):**
  ```json
  {
    "user": {
      "id": "usr_...",
      "email": "hodcse@jnnce.ac.in",
      "full_name": "Dr. Jalesh Kumar",
      "roles": ["admin"]
    },
    "token": "eyJhbGciOi..."
  }
  ```

### `GET /auth/me`
Retrieve currently authenticated user profile, permissions, and enrolled department info.

### `POST /auth/request-otp`
Request a 6-digit numeric OTP for student first-time onboarding or password reset.
- **Request Body:**
  ```json
  { "email": "student@jnnce.ac.in", "usn": "4JN22CS014" }
  ```

### `POST /auth/verify-otp`
Verify a received 6-digit OTP code.
- **Request Body:**
  ```json
  { "email": "student@jnnce.ac.in", "otp": "481920" }
  ```

### `POST /auth/reset-password`
Reset password using verified OTP.
- **Request Body:**
  ```json
  { "email": "student@jnnce.ac.in", "otp": "481920", "new_password": "NewSecurePassword123!" }
  ```

### `POST /auth/forgot-email`
Retrieve the masked email connected with an institutional USN.
- **Request Body:**
  ```json
  { "usn": "4JN22CS014" }
  ```
- **Response (200):**
  ```json
  { "masked_email": "ad***@gmail.com", "found": true }
  ```

---

## 2. Departmental Events & Dynamic Attendance (`/events`)

### `GET /events`
List all upcoming and past events. Supports category filter (`Technical`, `Cultural`, `Sports`, `Workshop`).

### `POST /events` *(Requires `faculty_coordinator` or `admin`)*
Create a new departmental event.

### `POST /events/:id/register` *(Requires `student`)*
Register for an event. Enforces eligibility constraints and atomic capacity check.

### `DELETE /events/:id/register`
Cancel an existing event registration, freeing up the seat.

### `POST /events/:id/attend` *(Dynamic Geo-Tagged QR Attendance)*
Scan and submit dynamic attendance token with coordinates.
- **Request Body:**
  ```json
  {
    "token": "eyJhbGciOi...",
    "latitude": 13.9723,
    "longitude": 75.5684,
    "device_fingerprint": "Mozilla/5.0..."
  }
  ```
- **Response (200):**
  ```json
  { "status": "attended", "message": "Attendance verified successfully at CSE Seminar Hall." }
  ```

### `POST /events/:id/glimpses` *(Retrospective Glimpse Studio)*
Upload and attach retrospective media, promo videos, and takeaways to past events.
- **Request Body:**
  ```json
  {
    "promo_url": "https://youtube.com/watch?v=...",
    "photos": ["https://storage.../photo1.webp", "https://storage.../photo2.webp"],
    "takeaways": "1st Prize won by Team Alpha, 2nd Prize won by Team Matrix.",
    "highlights": ["300+ Attendees", "12 Live Demos"]
  }
  ```

### `GET /events/:id/glimpses`
Fetch the public retrospective media collage and event summary.

---

## 3. COSMOBIT Publications & Articles (`/issues`, `/articles`)

### `GET /issues`
List published magazine issues (supports static fallback failover).

### `POST /issues` *(Requires `editor`, `faculty_coordinator`, or `admin`)*
Publish or draft a new magazine issue with metadata and Google Drive URL.

### `GET /issues/:id/file`
Stream authentic PDF issue document with draft leak protection.

### `GET /articles`
Search and list articles with category filters (`Technical`, `Research`, `Creative`, `Campus`).

### `GET /articles/:slug`
Retrieve full markdown article content with author byline and verified badges.

---

## 4. Administrative Governance & Bulk Ingestion (`/admin`)

### `GET /admin/stats`
Fetch high-level departmental metrics (total students, active events, issues, registrations).

### `POST /admin/students/bulk-upload` *(Requires `faculty_coordinator` or `admin`)*
Bulk import student records from parsed Excel (`.xlsx`) sheet.
- **Request Body:**
  ```json
  {
    "students": [
      { "usn": "4JN22CS001", "name": "Aditya Sharma", "semester": 6, "section": "A", "phone": "9876543210" },
      { "usn": "4JN22CS002", "name": "Bhavana K", "semester": 6, "section": "A" }
    ]
  }
  ```

### `POST /admin/students/promote-section` *(Requires `faculty_coordinator` or `admin`)*
Advance an entire section to the next semester in a single atomic transaction.
- **Request Body:**
  ```json
  {
    "from_semester": 4,
    "from_section": "B",
    "to_semester": 5,
    "to_section": "B"
  }
  ```

### `GET /admin/reports/participation` *(Faculty On-Duty Verification)*
Filter and inspect student attendance records by date, event, semester, and section.
- **Query Parameters**:
  - `date`: `YYYY-MM-DD`
  - `event`: Event title or ID
  - `semester`: 1-8
  - `section`: A, B, C, D
- **Response (200):**
  Includes `attendance_logs` with verified timestamps and venue details for On-Duty (OD) authorization.

### `POST /admin/faculty/assign-coordinator` *(Requires `admin` / HOD)*
Promote a departmental faculty member to Cosmos Faculty Coordinator.
