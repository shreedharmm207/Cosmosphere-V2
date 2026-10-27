# COSMOSPHERE API Reference

All requests and responses use JSON format. Protected endpoints require `Authorization: Bearer <JWT>` header.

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
Get event details, current remaining capacity, agenda, and registration criteria.

### `POST /events` (Coordinator / Admin)
Create a new department event.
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
    "eligible_semesters": [4, 6, 8]
  }
  ```

### `PUT /events/:id` (Coordinator / Admin)
Update event details or capacity.

---

## 5. Event Registrations (`/events/:id/registrations`)

### `POST /events/:id/registrations` (Concurrency Safe)
Register for an event.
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
- **Responses:**
  - `201 Created`: Registration confirmed with `registration_ref` (e.g. `REG-CSM-58219`).
  - `409 Conflict`: "You have already registered for this event with USN 4JN22CS089."
  - `422 Unprocessable`: "Event capacity reached. Registration is now closed."
  - `400 Bad Request`: "Registration deadline has passed" or "Branch not eligible".

### `GET /events/:id/registrations` (Coordinator / Admin)
View all registered attendees for the event.

### `GET /events/:id/registrations/export` (Coordinator / Admin)
Download attendee manifest as CSV.

---

## 6. Administration & Governance (`/admin`)

### `GET /admin/stats`
Departmental high-level overview (total issues, total articles, registrations count, upcoming events).

### `GET /admin/users`
List users, filter by role or department.

### `POST /admin/users/:id/roles` (Super Admin / Admin)
Assign or revoke user roles. Emits immutable audit log.

### `GET /admin/audit-logs` (Super Admin)
Retrieve chronological audit log of all administrative operations.
