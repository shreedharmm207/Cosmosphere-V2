# COSMOSPHERE: Perpetual Maintenance & Zero-Cost Architecture Runbook

> **Mission Objective:** Guarantee that the COSMOSPHERE platform operates **in perpetuity with ₹0 operational cost**, zero paid API/LLM tokens, and automatic defense against Cloudflare free-tier quota exhaustion.

---

## 1. Zero-Cost Architectural Safeguards & Quota Defenses

### A. Strict Cloudflare D1 Quota Defense (5,000,000 Row Reads / Day Free)
1. **Explicit Indexing on All Foreign Keys & Query Paths:**
   - Every filter and lookup (`event_id`, `user_id`, `usn`, `status`, `academic_year`, `transaction_ref`, `certificate_ref`) is indexed via B-Tree indices defined in [`server/src/db/migrate.ts`](file:///d:/Cosmosphere/server/src/db/migrate.ts).
   - **Zero Full Table Scans:** Public requests never scan unbounded tables. Queries on `events`, `magazine_issues`, `articles`, and `achievements` execute via direct indexed lookups.
2. **Static Read-Through Fallback (`public/data/magazine-archive-fallback.json`):**
   - The build process automatically generates a frozen snapshot of all published magazine editions and articles at [`client/public/data/magazine-archive-fallback.json`](file:///d:/Cosmosphere/client/public/data/magazine-archive-fallback.json).
   - If Cloudflare D1 ever reaches its daily read limit or returns HTTP 429 / 5xx, [`client/src/services/api.ts`](file:///d:/Cosmosphere/client/src/services/api.ts) transparently reads from this static cache. The public repository remains 100% accessible with zero downtime.

### B. Cloudflare Workers CPU Time Guard (10ms Limit Free)
- **Heavy Compute Offloaded:** No PDF parsing, text extraction, OCR, or image manipulation runs inside Cloudflare Worker request handlers.
- **Offline & Client-Side Extraction:** Text search indexing is executed either:
  1. Offline during scheduled batch sync via [`scripts/sync-google-drive.mjs`](file:///d:/Cosmosphere/scripts/sync-google-drive.mjs).
  2. Directly in the user's browser using Web Workers in `pdfjs-dist`.

### C. Zero Paid AI/LLM Token Invariant
- **No Third-Party Paid APIs:** No OpenAI, Anthropic, or external token billing APIs exist in the core processing pipelines.
- **Deterministic Extraction:** All parsing of magazine volumes, issues, semesters, and search indices uses deterministic regular expressions and `pdfjs-dist` AST text content extraction.

---

## 2. Autonomous Google Drive to Cloudflare R2 Ingestion Engine

Magazines placed in a shared Google Drive folder are streamed directly to Cloudflare R2 object storage without consuming local machine disk space.

### How to Run the Sync Engine

#### Option 1: One-Click Free GitHub Action (Recommended for Students & Faculty)
No coding or terminal access required. Any student or faculty coordinator can run the sync:
1. Navigate to the GitHub repository.
2. Click on the **Actions** tab.
3. Select **Autonomous Google Drive Magazine Ingestion** from the left sidebar.
4. Click **Run workflow**:
   - Optional: Enter a custom `Google Drive Shared Folder ID` if syncing a new folder.
   - Optional: Check `Dry Run` to inspect files without writing to R2 or the database.
5. Click the green **Run workflow** button.
   - The workflow streams new PDF files from Google Drive to Cloudflare R2.
   - Extracts page-by-page text indices using `pdfjs-dist`.
   - Automatically refreshes the static fallback snapshot and commits it to the repository.

#### Option 2: Local Terminal or Server Run
To run the ingestion engine manually from your workstation:
```bash
# 1. Preview changes (Dry Run)
node scripts/sync-google-drive.mjs --dry-run

# 2. Sync using a shared Google Drive folder ID
GDRIVE_FOLDER_ID="your_google_drive_folder_id" \
R2_ACCOUNT_ID="your_cloudflare_account_id" \
R2_ACCESS_KEY_ID="your_r2_access_key" \
R2_SECRET_ACCESS_KEY="your_r2_secret_key" \
node scripts/sync-google-drive.mjs

# 3. Ingest a single local PDF directly
node scripts/sync-google-drive.mjs --local-file "path/to/2026_05_MAY_COSMOBIT.pdf"
```

### Supported Naming Conventions
The engine deterministically extracts volume, issue, year, and month from naming patterns:
- `COSMOBIT_Vol_14_Issue_1_2025.pdf` &rarr; Volume 14, Issue 1, Session 2024-2025
- `2026_05_MAY_COSMOBIT.pdf` &rarr; Volume 5, Issue 1, Session 2025-2026
- `Cosmobit-2024-final.pdf` &rarr; Annual Edition 2024
- `COSMOBIT_Issue_5_May_2026.pdf` &rarr; Issue 5, May 2026

---

## 3. Database Disaster Recovery & Backup

### Cloudflare D1 Disaster Recovery Backup
To create a complete SQL backup of the production database:
```bash
# Export production D1 database to a local SQL file
npx wrangler d1 export cosmosphere-production --remote --output=./backups/backup-$(date +%Y%m%d).sql
```

### Restoring Cloudflare D1 from Backup
```bash
# Restore from a previous SQL backup snapshot
npx wrangler d1 execute cosmosphere-production --remote --file=./backups/backup-20261105.sql
```

### Local SQLite Development Backup
```bash
# Copy live SQLite database file
cp server/data/cosmosphere.sqlite server/data/cosmosphere-backup-$(date +%Y%m%d).sqlite
```

---

## 4. Periodic Maintenance Checklist

| Frequency | Action | Tool | Responsible Persona |
| :--- | :--- | :--- | :--- |
| **Weekly** | Automated Google Drive check for newly uploaded magazine issues | GitHub Action (`sync-gdrive.yml`) | Automated / COSMOS Coordinator |
| **Semester End** | Batch Section Promotion (`promoteSectionSemester`) | Admin Dashboard / HOD Panel | HOD / Admin |
| **Semester End** | Database Snapshot Export | `wrangler d1 export` | Technical Lead / Faculty Advisor |
| **Per Build** | Regenerate static read-through fallback | `npm run build` | Automated CI/CD |

---

## 5. Ideal Upload Size Limits & Resource Budget Policy

To preserve zero-cost serverless execution (Cloudflare Workers, D1, and R2) and prevent browser/memory crashes, strict size limits are enforced on both client and server:

| Upload Category | Ideal Limit | Allowed MIME Types | Rationale & Protection |
| :--- | :--- | :--- | :--- |
| **Magazine PDF (COSMOBIT)** | **50 MB** | `application/pdf` | Accommodates 60+ page full-color annual editions with embedded high-res photos while preventing serverless buffer OOM. |
| **Payment Receipt Screenshot** | **5 MB** | `image/png`, `image/jpeg`, `image/webp` | Generous for mobile screenshots from GPay/PhonePe while avoiding SQLite payload bloat. |
| **Student Avatar / Profile Photo** | **2 MB** | `image/png`, `image/jpeg`, `image/webp` | Crisp display headshot; prevents oversized image downloads on mobile data. |
| **Event Poster & Banner** | **10 MB** | `image/png`, `image/jpeg`, `image/webp` | Full 300 DPI promotional posters and circular graphics without quality loss. |
| **Event Retrospective Photo** | **10 MB** *(Max 30 photos)* | `image/png`, `image/jpeg`, `image/webp` | Preserves ceremony & prize distribution photo quality; capped at 30 items per event to keep galleries fast. |
| **Bulk Student Roster Spreadsheet** | **5 MB** *(Max 5,000 students)* | `.csv`, `.tsv`, `text/plain` | Holds up to 50,000+ student rows (a whole college intake) while blocking runaway file ingestion. |
| **Certificate Templates & Documents** | **5 MB** | `application/pdf`, `image/png`, `image/jpeg` | Official printable SVG/PDF vector templates. |

