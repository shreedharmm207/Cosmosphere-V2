# COSMOSPHERE Architecture Specification

## 1. Executive Summary
**COSMOSPHERE** is the digital publication, event coordination, and intelligence platform for the Department of Computer Science and Engineering at Jawaharlal Nehru New College of Engineering (JNNCE), Shivamogga. It unites **COSMOS** (the departmental forum) and **COSMOBIT** (the departmental magazine) into an integrated, secure, and maintainable platform.

---

## 2. Core Architectural Principles
1. **Separation of Concerns:** Clear separation between presentation, application logic, data persistence, and security enforcement.
2. **Institutional Continuity & Handover Ready:** The software is designed to survive student graduation cycles and faculty coordinator turnover. Access control, role assignment, and ownership transfer are manageable via administrative interfaces without requiring code changes.
3. **Server-Enforced Authorization:** Never trust the frontend. Every mutation, role check, and data access boundary is validated on the backend API.
4. **Relational Data Integrity:** Explicit foreign keys, uniqueness constraints, atomic transactions, and index optimization enforce invariants at the database level.
5. **Cost-Conscious & Pragmatic Deployment:** Runs on minimal resources (Node.js/Bun/Cloudflare Workers compatible) with zero expensive external dependencies for core functionality.
6. **Extensible Modular Boundaries:** Modules (Publications, Events, Activities, Document Processing) are isolated so future capabilities (such as OCR and Document Intelligence in Release 3) plug in cleanly without rewriting existing modules.

---

## 3. High-Level System Architecture

```
+-------------------------------------------------------------------------------+
|                                CLIENT LAYER                                   |
|   React 18 / TypeScript / Vite / Tailwind CSS / Lucide Icons / React Router   |
|                                                                               |
|   +-------------------+  +-------------------+  +-------------------------+   |
|   |  Public Portal    |  |  Student Portal   |  |   Admin & Editorial     |   |
|   |  - Landing Page   |  |  - Event Signup   |  |   - Issue/Article Mgmt  |   |
|   |  - COSMOBIT Mag   |  |  - Registrations  |  |   - Event & Registrations|   |
|   |  - Articles       |  |  - Profile        |  |   - User & Role Admin   |   |
|   |  - Events         |  |                   |  |   - Audit Logs          |   |
|   +-------------------+  +-------------------+  +-------------------------+   |
+---------------------------------------+---------------------------------------+
                                        | HTTPS / REST / JSON
                                        v
+-------------------------------------------------------------------------------+
|                                BACKEND LAYER                                  |
|                TypeScript / Hono HTTP Framework / Node.js Engine              |
|                                                                               |
|   +-------------------+  +-------------------+  +-------------------------+   |
|   | Security & Auth   |  | Business Services |  | Integrity & Concurrency |   |
|   | - JWT Validation  |  | - Publication Svc |  | - Atomic Capacity Lock  |   |
|   | - RBAC Middleware |  | - Event Engine    |  | - USN Uniqueness Check  |   |
|   | - Audit Logger    |  | - Registration Svc|  | - Strict Input Schema   |   |
|   +-------------------+  +-------------------+  +-------------------------+   |
+---------------------------------------+---------------------------------------+
                                        | Parameterized SQL
                                        v
+-------------------------------------------------------------------------------+
|                                DATABASE LAYER                                 |
|                   SQLite (WAL Mode) / D1-Compatible Schema                    |
|                                                                               |
|   - Users & Profiles          - Articles & Tags       - Document Metadata     |
|   - Roles & Permissions       - Events & Schedules    - Audit Logs            |
|   - Magazine Issues           - Event Registrations   - Platform Settings     |
+-------------------------------------------------------------------------------+
```

---

## 4. Component Structure

### 4.1 Frontend (`client/`)
- **`src/components/common/`**: Accessible UI components (Buttons, Inputs, Modals, Cards, Badges, Tabs, Alerts, Celestial Accents).
- **`src/components/layout/`**: Navbar, Mobile Drawer, Footer, Breadcrumbs, Admin Sidebar.
- **`src/components/magazine/`**: Issue Card, PDF Viewer modal/embed with zoom & download tracking, Volume selector.
- **`src/components/articles/`**: Article Card, Category Filter, Reading Progress, Author Byline, Markdown Renderer.
- **`src/components/events/`**: Event Card, Countdown Timer, Capacity Indicator, Registration Modal.
- **`src/pages/`**: Route views for Public, Student, and Administrative sections.
- **`src/context/`**: AuthContext (state, login, logout, role check helpers).
- **`src/services/`**: Typed API client interacting with backend endpoints.

### 4.2 Backend (`server/`)
- **`src/index.ts`**: Server bootstrap, middleware pipeline (CORS, Logger, Security Headers), route mounting.
- **`src/config.ts`**: Environment configuration and defaults.
- **`src/db/`**: SQLite database connection, schema definitions, and migration runner.
- **`src/middleware/`**:
  - `auth.ts`: Extracts and validates JWT tokens.
  - `rbac.ts`: Enforces role and permission requirements (`requireRole`, `requirePermission`).
  - `validate.ts`: Request payload validation.
- **`src/routes/`**:
  - `auth.ts`: Login, register, profile, Google OAuth callback, logout.
  - `issues.ts`: Magazine issue CRUD, public queries, download counter.
  - `articles.ts`: Article CRUD, category filters, publication status toggles.
  - `events.ts`: Event creation, editing, scheduling, eligibility criteria.
  - `registrations.ts`: Concurrency-safe event registration, USN validation, cancellation, CSV export.
  - `admin.ts`: User management, role assignment, platform settings.
  - `audit.ts`: Immutable audit logs querying for administrative scrutiny.
- **`src/services/`**: Business logic encapsulation for transactions and atomic capacity verification.

---

## 5. Technology Choices & Trade-Offs

| Component | Choice | Justification | Trade-off / Considerations |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | React 18 + Vite + TS | High performance, excellent ecosystem, type safety, fast hot reload. | Requires client-side state handling. |
| **Styling** | Tailwind CSS | Rapid, consistent design system; supports the restrained celestial branding. | Utility class density; mitigated via reusable components. |
| **Backend Framework** | Hono (TypeScript) | Lightweight, ultra-fast, zero-overhead, standards-based web fetch API. Compatible with Node.js, Cloudflare Workers, Bun. | Smaller ecosystem than Express, but modern and standard. |
| **Database** | SQLite (WAL mode) / Cloudflare D1 compatible | Zero maintenance, zero external cost, robust ACID transactions, high read performance, embeddable. | For multi-region clustering, requires Litestream or Cloudflare D1. Perfect for college department scale. |
| **Authentication** | JWT + Role-based tokens + Google OAuth ready | Stateless, scalable, compatible with decoupled clients and institutional sign-in. | Token revocation requires token versioning / short lifespans. |

---

## 6. Concurrency & Data Consistency Model
- **Event Registrations:** To prevent overselling event capacity, registration is wrapped in an atomic SQLite transaction (`BEGIN IMMEDIATE`). It checks current confirmed count vs `max_capacity` within the transaction before incrementing and inserting the registration row.
- **Unique Student Registrations:** A composite unique index on `(event_id, usn)` and `(event_id, user_id)` guarantees at the database level that no student can register twice for the same event, even under rapid double-click or parallel bot requests.
