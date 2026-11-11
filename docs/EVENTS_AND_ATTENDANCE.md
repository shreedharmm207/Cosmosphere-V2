# Departmental Events, Dynamic QR Attendance & Glimpse Studio

This document details the complete event lifecycle in COSMOSPHERE, covering multi-category event creation, dynamic anti-proxy attendance, retrospective glimpse curation, and faculty on-duty verification.

---

## 1. Multi-Category Departmental Events

COSMOSPHERE supports four primary departmental event categories:
- **Technical**: Hackathons, coding contests, technical symposiums, research paper tracks.
- **Cultural**: Department fest, music & dance competitions, skits, artistic showcases.
- **Sports**: Cricket, football, badminton tournaments, indoor chess/carrom leagues.
- **Workshops / Seminars**: Hands-on cloud workshops, alumni career talks, faculty development programs.

Each event specifies:
- Title, category, date, time, venue, and detailed description.
- Eligibility criteria (allowed semesters, sections).
- Maximum registration capacity.
- Registration fee (if applicable, with UPI ID / QR code verification).
- Lead Faculty and Student Coordinators.

---

## 2. Dynamic Geo-Tagged QR Attendance (Anti-Proxy Engine)

To eliminate paper sign-in sheets and remote proxy attendance, COSMOSPHERE implements an automated, cryptographic attendance system:

```
┌──────────────────────────────────────┐        ┌──────────────────────────────────────┐
│       COORDINATOR AUDITORIUM SCREEN  │        │            STUDENT MOBILE            │
│  Displays Dynamic QR Code            │        │  Opens Scanner in /student           │
│  • Token rotates every 15–30s        │        │  • Captures HTML5 Geolocation        │
│  • Signed JWT: { event_id, epoch }   │        │  • Posts coordinates + token         │
└──────────────────┬───────────────────┘        └──────────────────┬───────────────────┘
                   │                                               │
                   └───────────────────────┬───────────────────────┘
                                           │
                                           ▼
                       ┌──────────────────────────────────────┐
                       │           VERIFICATION GATE          │
                       │ 1. Token Signature valid?            │
                       │ 2. Window within 30 seconds?         │
                       │ 3. Student registered for event?     │
                       │ 4. Distance to Venue <= 100 meters?  │
                       │    (Haversine formula check)         │
                       └───────────────────┬──────────────────┘
                                           │ Pass
                                           ▼
                       ┌──────────────────────────────────────┐
                       │ Atomic Commit to attendance_logs     │
                       │ Updates status -> 'attended'         │
                       └──────────────────────────────────────┘
```

### Key Security Invariants:
1. **Dynamic Token Rotation**: The coordinator's active attendance session generates a fresh JWT token every 15–30 seconds. A photo taken by a proxy and forwarded to someone outside will expire before it can be scanned.
2. **Venue Geofencing**: The student's device coordinates are checked against the venue's latitude and longitude using the Haversine formula (enforcing max 100-meter threshold).
3. **Double-Attendance Prevention**: If a student has already been marked present, subsequent scans return an idempotent confirmation without duplicating logs.

---

## 3. Retrospective Glimpse Studio (Media & Memories)

For completed events, coordinators do not leave past event listings as empty cards. Instead, they curate an editorial **Glimpse Gallery**:

### Features:
- **Promo Video Embed**: YouTube / Vimeo teaser or event recap reel.
- **Photo Showcase**: Multi-image upload for event photos, prize distribution, and candid moments.
- **Dynamic Masonry Layout**: Photos are arranged automatically in a responsive visual collage.
- **Key Takeaways & Winners**: Formatted list of winners, runners-up, or workshop milestones.
- **Public Glimpse Modal**: Public visitors and students can click on any past event in the Events page to view the glimpse modal.

---

## 4. Faculty On-Duty (OD) Attendance Verification Log

When students participate in departmental competitions, sports tournaments, or symposiums during class hours, teaching faculty require immediate verification to grant academic attendance:

### Faculty Workflow:
1. Faculty member logs into the portal and navigates to the **Attendance Verification** tab in the dashboard.
2. Applies filters:
   - **Event Name**: (e.g. *Inter-College Code Sprint*)
   - **Date Range**: (e.g. *2026-05-15*)
   - **Section / Semester**: (e.g. *6th Sem, Section A*)
3. The table immediately displays:
   - Student Name & USN
   - Event Title & Category
   - Exact Timestamp of Attendance Scan
   - Verified Venue
4. Faculty can export the verified list to CSV or confirm On-Duty status in one click.

---

## 5. Digital Certificates & Verification

Upon event completion:
- Coordinators generate digital participation/winner certificates with a single click.
- Each certificate is embedded with an immutable cryptographic verification hash (`cert_hash`).
- Students can download their PDF certificate from their Student Dashboard.
- Public verification is supported at `/verify/cert/:certHash`.
