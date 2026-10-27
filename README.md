# COSMOSPHERE
### JNNCE CSE Student Activity & Intelligence Platform
> **One Department. Countless Stories. A Connected Community.**

---

## 1. Overview
**COSMOSPHERE** is the centralized digital platform for the Department of Computer Science & Engineering at **Jawaharlal Nehru New College of Engineering (JNNCE), Shivamogga**.

It bridges departmental publications, forums, student achievements, and academic events into a cohesive, secure, and modern digital hub:
- **COSMOS:** The CSE Departmental Student-Faculty Forum, driving workshops, hackathons, guest lectures, and student initiatives.
- **COSMOBIT:** The official CSE Departmental Magazine, showcasing technical papers, research, creative writing, and student achievements.
- **COSMOSPHERE:** The digital umbrella platform connecting publications, event registrations, and departmental intelligence.

---

## 2. Key Capabilities (Release 1: Core)
- **Celestial Editorial Design:** Restrained cosmic theme (subtle celestial geometry, high-contrast typography, WCAG AA accessible).
- **COSMOBIT Digital Library:** Volume/Issue archive with in-browser PDF reader, article bylines, and authorized downloads.
- **Real PDF Document Delivery Engine:** Authenticated streaming of valid PDF documents (`GET /api/v1/issues/:id/file`) with draft leak protection.
- **Departmental Article Engine:** Multi-category articles (Technical, Research, Creative, Campus, Alumni Spotlight) with rich markdown parsing.
- **COSMOS Event Management & Concurrency-Safe Registration:**
  - Automated capacity limits enforced with atomic database transactions (`BEGIN IMMEDIATE`).
  - Institutional USN-enforced duplicate prevention.
  - Cancelled registration reactivation support without unique constraint collisions.
  - Attendee management and CSV export for coordinators.
- **Institutional Role-Based Access Control (RBAC):**
  - Granular server-enforced permissions for `super_admin`, `admin`, `faculty_coordinator`, `editor`, `student`, and `guest`.
  - Dynamic role assignment without requiring code redeployments.
  - Protection against unauthorized admin revocations and last-admin lockout.
  - Production-hardened: dev persona switchers are disabled in production and stripped from production bundles.
  - Complete immutable audit logging for governance and transitions.
- **Handover & Institutional Continuity:**
  - Documented CLI access recovery for department coordinators (`npm run admin:recover`).
  - Zero external expensive dependencies (runs on local SQLite WAL / Cloudflare D1).

---

## 3. Quick Start Guide

### Prerequisites
- Node.js v18.0.0 or higher (v20+ / v24 recommended)
- npm v9.0.0 or higher

### Local Development Setup
1. **Clone the repository:**
   ```bash
   git clone https://github.com/jnnce-cse/cosmosphere.git
   cd cosmosphere
   ```

2. **Install all dependencies:**
   ```bash
   npm run setup
   ```

3. **Initialize Database & Seed Data:**
   ```bash
   npm run db:setup
   ```

4. **Start Development Servers (Frontend + Backend):**
   ```bash
   npm run dev
   ```
   - Frontend UI: `http://localhost:5173`
   - Backend API: `http://localhost:4000/api/v1`

5. **Run Automated Test Suite:**
   ```bash
   npm run test
   ```
   *(Executes 28 automated tests across 4 test suites verifying auth, publications, concurrency, and audit logs).*

---

## 4. Default Demonstration Credentials (Development Mode)
For development and institutional verification, the seed database includes sample accounts across all roles:

| Role | Email | Password | Primary Permissions |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `superadmin@jnnce.ac.in` | `CosmoAdmin2026!` | Full administrative, role assignment, audit logs |
| **Faculty Coordinator**| `coordinator.cosmos@jnnce.ac.in` | `CosmoCoord2026!` | Event creation, capacity management, attendee export |
| **Magazine Editor** | `editor.cosmobit@jnnce.ac.in` | `CosmoEditor2026!` | Issue curation, article review & publication |
| **Student** | `student.cse@jnnce.ac.in` | `CosmoStudent2026!` | Event registration, draft submission, profile |

*(In production, test user seeding is automatically disabled unless `ALLOW_PROD_SEED=true` is explicitly provided).*

---

## 5. Architecture & Documentation Directory
- [RELEASE_1_AUDIT.md](file:///d:/Cosmosphere/RELEASE_1_AUDIT.md): Comprehensive Release 1 engineering audit and stabilization report.
- [IMPLEMENTATION_PLAN.md](file:///d:/Cosmosphere/IMPLEMENTATION_PLAN.md): Incremental release roadmap & milestones.
- [ARCHITECTURE.md](file:///d:/Cosmosphere/ARCHITECTURE.md): System design, data flow, component hierarchy.
- [DATABASE.md](file:///d:/Cosmosphere/DATABASE.md): Schema, relational constraints, entity models, and DDL.
- [API.md](file:///d:/Cosmosphere/API.md): Full REST API endpoint reference and payload specifications.
- [SECURITY.md](file:///d:/Cosmosphere/SECURITY.md): Threat mitigation, RBAC matrix, and audit controls.
- [DEPLOYMENT.md](file:///d:/Cosmosphere/DEPLOYMENT.md): Production hosting, PM2/Nginx setup, and backup guide.
- [TESTING.md](file:///d:/Cosmosphere/TESTING.md): Verification suites, automated tests, and test results.
- [.env.example](file:///d:/Cosmosphere/.env.example): Environment variable blueprint.

---

## 6. Project Status & Current State Handoff
- **Active Release:** **Release 1: COSMOSPHERE Core**
- **Audit Status:** **PASS WITH LIMITATIONS** (See [RELEASE_1_AUDIT.md](file:///d:/Cosmosphere/RELEASE_1_AUDIT.md)).
- **Future Releases (To be commenced after Release 1 institutional handover):**
  - Release 2: Student Activity and Intelligence (VTU activity points, verification workflows).
  - Release 3: Document Intelligence (OCR, document ingestion, candidate extraction).
