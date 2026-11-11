# COSMOBIT Publications & Document Intelligence Engine

This document details the publication pipeline for **COSMOBIT**, the official departmental magazine of CSE, JNNCE.

---

## 1. Overview & Core Philosophy

COSMOBIT is published periodically (monthly/bi-annual issues) featuring technical papers, faculty insights, campus events, and student creative writing.

To guarantee **perpetual zero operational cost**, the magazine engine operates without any paid cloud OCR or AI vision APIs:
- Heavy PDF parsing and text extraction are performed **deterministically on the client device** using `pdfjs-dist`.
- Server-side processing runs lightweight metadata indexing and SQLite storage.
- Full magazine PDFs are stored via distributed zero-cost storage (e.g. departmental Google Drive or Cloudflare R2).

---

## 2. Issue Ingestion & Deterministic Article Extraction

When a Cosmos Coordinator or Editor uploads a new magazine issue:

```
┌────────────────────────────────────────────────────────┐
│           COSMOBIT ISSUE CREATION WORKFLOW             │
└────────────────────────────────────────────────────────┘
                           │
       Coordinator provides Title, Month, Year,
       and optional Google Drive PDF link
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│             CLIENT-SIDE PDF PARSER (pdfjs-dist)        │
│ 1. Scans document text streams page by page.           │
│ 2. Extracts Table of Contents and article headings.    │
│ 3. Maps author names to departmental scholar USNs.     │
│ 4. Renders high-resolution raster canvases of key      │
│    pages to pick the most relevant article image.      │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│              SERVER REGISTRATION & STORAGE             │
│ • Creates record in issues table                       │
│ • Inserts extracted articles into articles table       │
│ • Sets publication status (draft or published)         │
└────────────────────────────────────────────────────────┘
```

---

## 3. Google Drive Cloud-to-Cloud Integration

To avoid consuming expensive database or server bandwidth, coordinators can link magazines hosted on Google Drive:
- If a Google Drive URL is provided, the platform automatically presents a **"Read Full Issue on Drive"** button.
- Readers can either read the extracted articles directly on the website with rich typography or open the full original layout on Google Drive.
- The `scripts/sync-google-drive.mjs` script allows automated batch syncing of shared departmental Drive folders into local/R2 archives.

---

## 4. Offline Static Fallback Architecture

To ensure the magazine archive remains accessible even during cloud outages, network maintenance, or database pauses, the platform maintains a **Static Fallback Manifest**:

### How It Works:
1. During `npm run build`, the script `scripts/generate-fallback.mjs` queries the database and generates:
   - `client/public/data/magazine-archive-fallback.json`
2. When a user visits `/publications`:
   - The frontend first attempts to query the active API endpoint (`/api/v1/issues`).
   - If the backend is unreachable or under maintenance, the client automatically falls back to `magazine-archive-fallback.json`.
   - The user seamlessly browses past issues and read articles without noticing any error.

---

## 5. Article Categorization & Bylines

Extracted articles are categorized into:
- `Technical`: Emerging technologies, AI/ML, cloud computing, cybersecurity.
- `Research`: Faculty and student papers, literature surveys.
- `Creative`: Poetry, editorial essays, philosophical reflections.
- `Campus`: Departmental achievements, hackathon debriefs, symposium summaries.
- `Alumni Spotlight`: Interviews and career advice from CSE alumni.

Each article includes:
- Title, Author Name, Scholar USN, Publication Date, Read Time, and Curated Cover Image.
- Complete markdown-rendered content with code block and image support.
