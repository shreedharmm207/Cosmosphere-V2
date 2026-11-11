# COSMOSPHERE
### JNNCE CSE Student Activity & Intelligence Platform
> **One Department. Countless Stories. A Connected Community.**

---

## 1. Overview
**COSMOSPHERE** is the official centralized digital platform for the Department of Computer Science & Engineering at **Jawaharlal Nehru New College of Engineering (JNNCE), Shivamogga**.

It connects departmental publications, academic forums, student achievements, and curricular events into a secure, zero-cost, long-term digital hub:
- **COSMOS:** The CSE Departmental Student-Faculty Forum powering hackathons, cultural & sports events, technical workshops, and student initiatives.
- **COSMOBIT:** The departmental magazine showcasing technical articles, research papers, creative writing, and student achievements.
- **COSMOSPHERE:** The unified web platform linking student journeys, dynamic anti-proxy attendance, automated certificates, and departmental intelligence.

---

## 2. Instant Localhost Quickstart (3 Steps)

### Prerequisites:
- **Node.js**: v20+ LTS recommended (v18.0+ supported)
- **npm**: v9+ or v10+

### Launching in 3 Commands:
```bash
# 1. Install dependencies for both client and server
npm run setup

# 2. Migrate database schema and seed real departmental data
npm run db:setup

# 3. Launch both Frontend and Backend concurrently
npm run dev
```

Your local application is now running:
- **Frontend UI**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:4000](http://localhost:4000)
- **API Health Check**: [http://localhost:4000/api/health](http://localhost:4000/api/health)

*(To stop both processes cleanly, press `Ctrl + C` in the terminal).*

---

## 3. Pre-Configured Demonstration Accounts

The database comes pre-seeded with real departmental data from **COSMOBIT Issue-5 (May 2026)**:

| Institutional Role | Email / Login ID | Password | Key Capabilities |
| :--- | :--- | :--- | :--- |
| **Head of Department (HOD)** | `hodcse@jnnce.ac.in`<br>*(also `admin@jnnce.ac.in`)* | `admin123` | Departmental governance, assign/revoke coordinator roles, manage faculty & scholars, storage telemetry & purge |
| **Faculty Coordinator** *(Promoted by HOD)* | *Any promoted faculty member*<br>*(e.g., promoted via HOD portal)* | `faculty123` | Event creation (Tech/Cultural/Sports), QR attendance scanner, magazine upload, bulk `.xlsx` scholar upload, section promotion |
| **Teaching Faculty (26 Pre-seeded)** | `kmpoornima@jnnce.ac.in`<br>`sankhya.nayak@jnnce.ac.in`<br>*(or any CSE faculty email)* | `faculty123` | Student directory, section-wise filters, On-Duty (OD) attendance verification logs |
| **Student (CSE Scholar)** | `4jn22cs001@jnnce.ac.in`<br>*(or USN: `4JN22CS001`)* | `student123` | View departmental journey, register for events, scan attendance dynamic QR, view badges & certificates |
| **Super Admin** | `superadmin@jnnce.ac.in` | `admin123` | System audit logs, emergency role recovery, role management |

---

## 4. Key Platform Features

- **Unified Authentication & Student Onboarding**:
  - Email/USN and Password login for all roles.
  - Automated first-time student onboarding via USN verification and 6-digit OTP email activation.
  - Self-service Forgot Password and Forgot Email flows.
- **Bulk Excel (.xlsx) Import & Section Promotion**:
  - Cosmos Coordinators can upload departmental `.xlsx` spreadsheets to create or update student profiles section-wise.
  - One-click batch semester promotion (e.g., advancing all students in `4th Sem, Sec B` to `5th Sem, Sec B`).
- **Multi-Category Events (Tech, Cultural, Sports, Workshops)**:
  - Automated capacity limits enforced with atomic database transactions (`BEGIN IMMEDIATE`).
  - **Dynamic QR Attendance Engine**: 15–30s rotating cryptographic tokens verified with HTML5 Geolocation (Haversine formula within 100m of venue) preventing proxy attendance.
  - **Retrospective Glimpse Studio**: Past events showcase rich masonry photo galleries, promo video embeds, and takeaways.
- **Faculty On-Duty (OD) Attendance Verification Log**:
  - Teaching professors can filter participation by Date, Event Name, or USN to instantly verify event attendance and grant academic attendance.
- **COSMOBIT Publications & Document Intelligence**:
  - Deterministic client-side PDF text extraction and article cover-image selection via `pdfjs-dist` (zero paid LLM/OCR APIs).
  - Departmental Google Drive cloud read-through integration.
  - Static offline read-through fallback (`magazine-archive-fallback.json`) ensuring uninterrupted reading during server maintenance.
- **Enterprise Security & Privacy**:
  - Strict sliding-window token-bucket rate limiters (15 req/min auth, 180 req/min global).
  - Student contact privacy: personal emails and phones are hidden from public endpoints and only visible to authorized coordinators and the scholar themselves.
  - Zero external expensive dependencies: runs permanently on free tier Cloudflare Pages + free container backend with SQLite WAL / Cloudflare D1.

---

## 5. Segregated Documentation Directory

For deep-dive technical guides, refer to the dedicated documentation files:

| Topic | Document Link | Description |
| :--- | :--- | :--- |
| **Local Development** | [docs/LOCAL_DEVELOPMENT.md](file:///d:/Cosmosphere/docs/LOCAL_DEVELOPMENT.md) | Setup walkthrough, port configurations, and troubleshooting common local errors. |
| **Auth & Governance** | [docs/AUTHENTICATION_AND_ROLES.md](file:///d:/Cosmosphere/docs/AUTHENTICATION_AND_ROLES.md) | Unified login, student onboarding, OTP lifecycle, RBAC, and section promotion. |
| **Events & Attendance** | [docs/EVENTS_AND_ATTENDANCE.md](file:///d:/Cosmosphere/docs/EVENTS_AND_ATTENDANCE.md) | Multi-category events, 30s rotating QR attendance, geofencing, and glimpse studio. |
| **Publications & OCR** | [docs/MAGAZINE_AND_PUBLICATIONS.md](file:///d:/Cosmosphere/docs/MAGAZINE_AND_PUBLICATIONS.md) | COSMOBIT pipeline, client-side PDF parsing, Google Drive sync, and static fallback. |
| **Security & Privacy** | [docs/SECURITY_AND_PRIVACY.md](file:///d:/Cosmosphere/docs/SECURITY_AND_PRIVACY.md) | Rate limiting, PII protection, secure HTTP headers, and anti-proxy defenses. |
| **Production Deployment** | [docs/ZERO_COST_DEPLOYMENT.md](file:///d:/Cosmosphere/docs/ZERO_COST_DEPLOYMENT.md) | Step-by-step ₹0 perpetual deployment on Cloudflare Pages and Render free tier. |
| **REST API Reference** | [API.md](file:///d:/Cosmosphere/API.md) | Complete endpoints, request/response payloads, and rate limits. |
| **Database Schema** | [DATABASE.md](file:///d:/Cosmosphere/DATABASE.md) | SQLite relational tables, indexes, triggers, and entity relationships. |
| **Automated Testing** | [TESTING.md](file:///d:/Cosmosphere/TESTING.md) | Vitest verification suites (40 tests across 5 test suites). |

---

## 6. Project Verification & Commands

```bash
# Run backend test suite (40 tests)
npm test

# Build production bundle (Server tsc + Static Fallback Generator + Client Vite)
npm run build

# Regenerate static magazine fallback archive
npm run build:fallback

# Run database setup
npm run db:setup
```
