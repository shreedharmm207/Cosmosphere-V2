# COSMOSPHERE API Reference

All requests and responses use JSON format unless streaming binary documents or CSV attachments. Protected endpoints require an `Authorization: Bearer <JWT>` header.

Base path: `/api/v1`

---

## 1. Authentication & Identity (`/auth`)

### `POST /auth/register`
Create a new student or general user account.
- **Request Body:**
  ```json
  {
    "email": "student@jnnce.ac.in",
    "password": "SecurePassword123!",
    "full_name": "Aditi Sharma",
    "usn": "4JN22CS014",
    "department": "CSE",
    "semester": 6,
    "section": "A",
    "phone": "9876543210"
  }
  ```
- **Response (201):**
  ```json
  {
    "user": { "id": "usr_...", "email": "...", "full_name": "...", "roles": ["student"] },
    "token": "eyJhbG..."
  }
  ```

### `POST /auth/login`
Authenticate with email and password.
- **Request Body:**
  ```json
  { "email": "admin@jnnce.ac.in", "password": "Password" }
  ```
- **Response (200):**
  ```json
  {
    "user": { "id": "usr_...", "email": "...", "roles": ["admin"] },
    "token": "eyJhbG..."
  }
  ```

### `GET /auth/me`
Retrieve currently logged-in user profile with assigned roles and permissions.

---

## 2. Publications & Issues (`/issues`)

### `GET /issues`
Query published magazine issues (public).
- **Query Params:** `academic_year`, `limit`, `offset`
- **Response (200):** Array of magazine issue records.

### `GET /issues/:id`
Get full issue metadata including table of contents/articles.

### `POST /issues/:id/download`
Record a download event and return secure direct PDF URL.

### `POST /issues` (Admin / Editor)
Create a new issue.
- **Permission:** `issues:write`

### `PATCH /issues/:id/status` (Admin / Editor)
Publish or archive an issue.
- **Permission:** `issues:publish`

---

## 3. Articles (`/articles`)

### `GET /articles`
List articles. Default returns only `status = 'published'` unless requester has editorial permissions.
- **Query Params:** `category`, `tag`, `issue_id`, `search`, `limit`, `offset`

### `GET /articles/:slug`
Fetch full article with author profile. Increments view counter.

### `POST /articles` (Editor / Faculty / Student Author)
Draft a new article.
- **Permission:** `articles:write`

### `PUT /articles/:id`
Update an article.

### `PATCH /articles/:id/status` (Editor / Admin)
Approve and publish or reject draft.
- **Permission:** `articles:publish`

---

## 4. Events (`/events`)

### `GET /events`
List public upcoming, ongoing, and past events.
- **Query Params:** `status`, `category`, `limit`

### `GET /events/:slug`
Get event details, current remaining capacity, agenda, registration criteria, fee parameters, and retrospective media gallery.

### `POST /events` (Coordinator / Admin)
Create a new department event. Supports both free events and optional paid events with coordinator UPI configuration.
- **Permission:** `events:write`
- **Request Body:**
  ```json
  {
    "title": "COSMOS HackSprint 2026",
    "slug": "cosmos-hacksprint-2026",
    "category": "Hackathon",
    "description": "24-hour intra-college hackathon organized by COSMOS.",
    "venue": "CSE Computing Lab 3 & Seminar Hall",
    "start_time": "2026-11-15T09:00:00Z",
    "end_time": "2026-11-16T12:00:00Z",
    "registration_deadline": "2026-11-12T23:59:59Z",
    "max_capacity": 120,
    "eligible_branches": ["CSE", "ISE", "AIML"],
    "eligible_semesters": [4, 6, 8],
    "is_paid": true,
    "fee_amount": 15000,
    "coordinator_upi_id": "coordinator@oksbi",
    "coordinator_upi_name": "CSE Student Coordinator"
  }
  ```

### `POST /events/propose` (Student / Student Coordinator)
Submit an event proposal for faculty coordinator approval.
- **Request Body:** Similar to `POST /events`, with optional `fee_amount` and `coordinator_upi_id`.

### `PUT /events/:id` (Coordinator / Admin)
Update event details. Enforces `upi_locked` immutability check: once student registrations or payments have initiated, `fee_amount`, `coordinator_upi_id`, and `is_paid` cannot be altered.

### `POST /events/:id/coordinators-by-usn` (Faculty Coordinator / Admin)
Appoint a student event coordinator by their University Seat Number (USN).
- **Request Body:** `{ "usn": "4JN22CS089", "role": "Student Lead Coordinator" }`

### `POST /events/:id/gallery` (Coordinator / Admin)
Publish or update the post-event asymmetric editorial photo gallery, key takeaways, and laureates.
- **Request Body:**
  ```json
  {
    "gallery": [
      {
        "url": "/api/v1/documents/doc_123/file",
        "caption": "Grand Valedictory Ceremony and Prize Distribution",
        "tag": "Valedictory",
        "highlight": true
      }
    ]
  }
  ```

---

## 5. Event Registrations & Payment Reconciliation

### `POST /events/:id/registrations` (Concurrency Safe)
Register for an event. Free events immediately transition to `confirmed`. Paid events initialize in `pending_payment` and generate a standard NPCI `upi://pay` URI.
- **Request Body:**
  ```json
  {
    "student_name": "Rohan Gowda",
    "usn": "4JN22CS089",
    "email": "rohan@jnnce.ac.in",
    "department": "CSE",
    "semester": 6,
    "section": "B",
    "phone": "9988776655"
  }
  ```
- **Paid Event Response (201 Created):**
  ```json
  {
    "message": "Registration initiated. Please complete the UPI fee transfer and submit the 12-digit UTR.",
    "registration_id": "reg_173000...",
    "registration_ref": "REG-CSM-58219",
    "status": "pending_payment",
    "is_paid": true,
    "fee_amount": 15000,
    "payment": {
      "id": "pay_...",
      "amount": 15000,
      "target_upi_id": "coordinator@oksbi",
      "target_upi_name": "CSE Coordinator",
      "payment_status": "PENDING",
      "upi_pay_url": "upi://pay?pa=coordinator%40oksbi&pn=CSE%20Coordinator&am=150.00&cu=INR&tn=REG-CSM-58219"
    }
  }
  ```

### `POST /events/:id/payments/submit`
Submit student UPI payment proof (12-digit numeric Bank Reference / UTR Number + optional screenshot).
- **Validation:** Enforces 12-digit numeric regex (`^[0-9]{12}$`) and global uniqueness across registrations. Locks event `upi_locked = 1`.
- **Request Body:**
  ```json
  {
    "registration_id": "reg_173000...",
    "transaction_ref": "123456789012",
    "proof_image": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA..."
  }
  ```
- **Response (200):**
  ```json
  {
    "message": "Payment details submitted successfully. Verification by the event coordinator is pending.",
    "payment_status": "UNDER_REVIEW",
    "transaction_ref": "123456789012",
    "proof_doc_id": "doc_..."
  }
  ```

### `GET /events/:id/payments` (Coordinator / Admin)
Retrieve payments reconciliation queue for an event with financial metrics.
- **Query Params:** `status` (`all`, `PENDING`, `UNDER_REVIEW`, `CONFIRMED`, `REJECTED`)
- **Response (200):**
  ```json
  {
    "payments": [
      {
        "id": "pay_...",
        "registration_id": "reg_...",
        "registration_ref": "REG-CSM-58219",
        "student_name": "Rohan Gowda",
        "usn": "4JN22CS089",
        "amount": 15000,
        "payment_status": "UNDER_REVIEW",
        "transaction_ref": "123456789012",
        "proof_doc_id": "doc_..."
      }
    ],
    "metrics": {
      "total_records": 1,
      "pending": 0,
      "under_review": 1,
      "confirmed": 0,
      "rejected": 0,
      "total_collected_paise": 0
    }
  }
  ```

### `POST /events/:id/payments/:payment_id/verify` (Coordinator / Admin)
Approve or reject a student payment in an atomic database transaction.
- **Request Body:**
  ```json
  {
    "action": "CONFIRM"
  }
  ```
  *Or for rejection:*
  ```json
  {
    "action": "REJECT",
    "rejection_reason": "UTR not reflected in coordinator bank statement."
  }
  ```
- **Behavior:**
  - `CONFIRM`: Sets `payment_status = 'CONFIRMED'` and registration `status = 'confirmed'`.
  - `REJECT`: Sets `payment_status = 'REJECTED'`, registration `status = 'cancelled'`, and decrements `events.current_count` to free up the seat.

### `GET /events/:id/payments/export` (Coordinator / Admin)
Download complete payment and settlement reconciliation manifest as CSV.
- **Response:** `Content-Type: text/csv; charset=utf-8` with attachment filename `payments-<slug>.csv`.

---

## 6. Documents & Proof Artifacts (`/documents`)

### `GET /documents/:id/file`
Stream stored document or proof screenshot directly to the browser (supports disk files, Base64 data URLs, and inline preview headers).
- **Response:** Binary image/document with `Content-Disposition: inline` and caching headers.

### `GET /documents/:id`
Fetch document metadata (`id`, `filename`, `mime_type`, `size_bytes`, `created_at`).

---

## 7. Administration & Governance (`/admin`)

### `GET /admin/stats`
Departmental high-level overview (total issues, total articles, registrations count, upcoming events).

### `GET /admin/users`
List users, filter by role, semester, section, or department.

### `POST /admin/users/:id/roles` (Super Admin / Admin)
Assign or revoke user roles. Emits an immutable audit log.

### `GET /admin/audit-logs` (Super Admin)
Retrieve chronological audit log of administrative and financial operations.
