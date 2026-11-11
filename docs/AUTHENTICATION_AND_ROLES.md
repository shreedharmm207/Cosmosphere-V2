# Institutional Authentication & Access Governance

This document describes the authentication flows, role-based access control (RBAC), student onboarding workflows, and credential lifecycle in COSMOSPHERE.

---

## 1. Unified Authentication Architecture

COSMOSPHERE uses a **Unified Login Portal** (`/login`) that accepts Email (or institutional USN) and Password for all participants. The system issues signed JWT bearer tokens and automatically redirects users to their appropriate dashboard based on their highest active role:

```
              ┌─────────────────────────────┐
              │      POST /api/v1/auth/login│
              │   (Email / USN + Password)  │
              └──────────────┬──────────────┘
                             │
                             ▼
              ┌─────────────────────────────┐
              │   Role-Based Redirection    │
              └──────────────┬──────────────┘
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
┌──────────────────┐┌──────────────────┐┌──────────────────┐
│ Head of Dept     ││ Faculty / Coord  ││ Student Portal   │
│ (/admin)         ││ (/admin)         ││ (/student)       │
│ Full Governance  ││ Events & Reports ││ Journey & Badges │
└──────────────────┘└──────────────────┘└──────────────────┘
```

---

## 2. Institutional Role Hierarchy & Permissions

| Role Key | Typical Holder | Primary Permissions & Responsibilities |
| :--- | :--- | :--- |
| `super_admin` | Department Tech Lead / Dean | Emergency role recovery, system-wide audit inspection, last-admin protection. |
| `admin` | Head of Department (HOD) | Institutional governance, assign Faculty Coordinators, view all student metrics, oversee events and issues. Email is fixed (`hodcse@jnnce.ac.in`), display name customizable. |
| `faculty_coordinator` | Cosmos Staff Coordinators | Create & manage events (Tech/Cultural/Sports), run QR attendance sessions, bulk-upload students (`.xlsx`), promote sections, upload magazines and curate retrospective galleries. |
| `faculty` | CSE Teaching Faculty | Read-only directory access to all CSE students (Section A/B/C/D across 8 Semesters), filter student participation by Date & Event Name for On-Duty (OD) attendance confirmation. |
| `student` | Enrolled CSE Scholar | Register for events, scan attendance dynamic QR, earn departmental badges, access digital certificates, submit magazine articles. |

---

## 3. Student First-Time Onboarding & Self-Service Flow

Students whose records were imported by coordinators via Excel (`.xlsx`) must complete a secure first-time sign-in before accessing the platform:

```
1. Student navigates to /login and clicks "First Time Signing In?"
2. Enters Institutional USN (e.g. 4JN22CS014).
3. System verifies USN exists in the database.
4. Student enters their personal/institutional email address.
5. System dispatches a 6-digit numeric OTP (expires in 10 minutes).
6. Student submits OTP to POST /api/v1/auth/verify-otp.
7. Upon verification, student sets a secure personal password.
8. Account is activated; subsequent logins use Email + Password.
```

### Password & Email Recovery Workflows:
- **Forgot Password**:
  1. Student navigates to `/login` -> **Forgot Password**.
  2. Enters registered email.
  3. System sends a 6-digit OTP.
  4. Student verifies OTP and resets password (`POST /api/v1/auth/reset-password`).
- **Forgot Email**:
  1. Student navigates to `/login` -> **Forgot Registered Email**.
  2. Enters their USN.
  3. System displays the masked email linked with that USN (`jo***@gmail.com`).
  4. Student is prompted to proceed to login with that email and password.
- **Email Change Policy**:
  To protect against student account hijacking, registered email addresses cannot be arbitrarily modified by students. Any student requiring an email update must contact the **Cosmos Faculty Coordinator**, who can update scholar records in the Admin Dashboard.

---

## 4. Bulk Scholar Management & Section Promotion

Departmental administrators manage students in bulk through the **Admin Dashboard** (`/admin`):

### A. Bulk Student Upload via Excel (`.xlsx`)
- **Location**: Admin Dashboard -> Student Directory -> **Bulk Upload (.xlsx)**
- **Accepted File Formats**: Standard `.xlsx` or `.xls` spreadsheet
- **Columns Supported**:
  - `USN` (Mandatory, e.g., `4JN22CS001`)
  - `Name` / `Full Name` (Mandatory, e.g., `Ananya Rao`)
  - `Semester` (Integer 1 to 8)
  - `Section` (`A`, `B`, `C`, or `D`)
  - `Phone` (Optional)
- **Validation**: In-browser preview parses rows, checks for duplicate USNs, and flags invalid semesters before making an atomic batch API request.

### B. Batch Section Promotion (Semester Advancement)
At the end of an academic semester, coordinators advance whole classes without manually editing records:
- **Location**: Admin Dashboard -> Student Directory -> **Promote Entire Section**
- **Action**: Select Source Semester & Section (e.g., `Semester 4, Section B`) and Target Semester & Section (e.g., `Semester 5, Section B`).
- **Execution**: The database atomically updates all matching scholar records in a single query.
- **Individual Scholar Edits**: Any individual student's name, section, semester, phone, or bio can also be edited directly by clicking **Edit Student**.

---

## 5. Security & Rate-Limiting Controls

Authentication endpoints are protected against brute-force attacks and credential stuffing via a sliding-window rate limiter:
- **Strict Auth Limit**: Max **15 requests per minute** per client IP on `/login`, `/register`, `/request-otp`, `/verify-otp`, and `/reset-password`.
- **Global API Limit**: Max **180 requests per minute** per client IP.
- **Session Tokens**: Cryptographically signed HMAC-SHA256 JWTs containing `{ sub: userId, email, roles, exp }`.

---

## 6. Official Faculty Registry & HOD Governance

All 26 teaching faculty members are pre-seeded with general `role_faculty` access. The Head of Department (HOD) operates as the primary administrator with the authority to promote faculty to COSMOS Coordinators and manage scholars:

### A. Head of Department (HOD) Access
- **Permanent Email**: `hodcse@jnnce.ac.in` (also accepts login aliases `admin@jnnce.ac.in` and `jaleshkumar@jnnce.ac.in`)
- **Default Password**: `admin123` (Changeable via Admin Profile)
- **HOD Capabilities**:
  - Dynamically promote any teaching faculty member to **COSMOS Coordinator** (`faculty_coordinator`) and demote them back to standard faculty at will.
  - Add, edit, or delete faculty members.
  - Add, edit, or delete students.
  - Run zero-cost storage telemetry audits and purge outdated audit logs.

### B. Teaching Faculty Initial Credentials
- **Default Password**: `faculty123`
- **Official Roster (26 Members)**:
  - `jaleshkumar@jnnce.ac.in` (Dr. Jalesh Kumar - Professor & Head)
  - `kmpoornima@jnnce.ac.in` (Dr. Poornima K M - Professor)
  - `ravindra@jnnce.ac.in` (Dr. Ravindra S - Associate Professor)
  - `sankhya.nayak@jnnce.ac.in` (Dr. Sankhya N Nayak - Associate Professor)
  - `benakappasm@jnnce.ac.in` (Dr. Benakappa S M - Associate Professor)
  - `gaanavi4@jnnce.ac.in` (Dr. Ganavi M - Associate Professor)
  - `vedanandade@jnnce.ac.in` (Mr. Vedananda D E - Assistant Professor)
  - `sreedevis@jnnce.ac.in` (Mrs. Sreedevi S - Assistant Professor)
  - `thaseen194@jnnce.ac.in` (Mrs. Thaseen Bhashith - Assistant Professor)
  - `hiriyanna@jnnce.ac.in` (Mr. Hiriyanna G S - Assistant Professor)
  - `manohar@jnnce.ac.in` (Mr. Manohar Nelli V - Assistant Professor)
  - `sathyacse@jnnce.ac.in` (Mr. Sathyanarayan S - Assistant Professor)
  - `sowmyad84@jnnce.ac.in` (Mrs. Sowmya D - Assistant Professor)
  - `narendra@jnnce.ac.in` (Dr. Narendra Kumar S - Assistant Professor)
  - `sandeepb@jnnce.ac.in` (Mr. Sandeep B - Assistant Professor)
  - `ayeshasiddiqa@jnnce.ac.in` (Mrs. Ayesha Siddiqa - Assistant Professor)
  - `pushpa@jnnce.ac.in` (Mrs. Pushpa R N - Assistant Professor)
  - `nandish.m@jnnce.ac.in` (Dr. Nandish M - Assistant Professor)
  - `mohan@jnnce.ac.in` (Dr. Mohan H G - Assistant Professor)
  - `radhikasn@jnnce.ac.in` (Mrs. Radhika S N - Assistant Professor)
  - `rashmiv@jnnce.ac.in` (Mrs. Rashmi V - Assistant Professor)
  - `devaraj@jnnce.ac.in` (Mr. Devaraj F V - Assistant Professor)
  - `ashwinisp@jnnce.ac.in` (Mrs. Ashwini S P - Assistant Professor)
  - `chandanaks@jnnce.ac.in` (Mrs. Chandana K S - Assistant Professor)
  - `akshaynyk@jnnce.ac.in` (Mr. Akshay Nayak B S - Assistant Professor)
  - `vanithad@jnnce.ac.in` (Mrs. Vanitha D - Assistant Professor)

