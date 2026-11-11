# Zero-Cost Production Deployment Guide (₹0 Recurring)

This guide provides the complete, field-tested production deployment blueprint for COSMOSPHERE, designed to run perpetually at **₹0 recurring expense** while avoiding the traps of ephemeral free tiers.

---

## 1. Executive Summary & Critical Roadblocks to Avoid

When building a long-term college department project on free cloud tiers, several architectural traps must be prevented:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CRITICAL ROADBLOCKS MATRIX                      │
├─────────────────────────┬──────────────────────┬───────────────────────┤
│ Cloud Service           │ Trap / Vulnerability │ Permanent Zero-Cost   │
│                         │                      │ Solution              │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Render Free PostgreSQL  │ 🚨 DELETES ALL DATA  │ ❌ NEVER use Render DB│
│                         │ after 30 days!       │ ✅ Use Turso (SQLite) │
│                         │                      │ or Neon/Supabase (PG) │
│                         │                      │ or Cloudflare D1      │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Render Free Web Service │ 🚨 Disk is Ephemeral │ ❌ NEVER save uploads │
│ (Compute Instance)      │ (wiped on restart /  │ to local Render disk  │
│                         │ redeploy / sleep)    │ ✅ Use Cloudflare R2  │
│                         │                      │ or Cloudinary or GDrive│
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Render Inactivity Sleep │ ⏱️ 50–60s cold start │ ✅ Free 10-min ping via│
│                         │ after 15m idle       │ cron-job.org to keep  │
│                         │                      │ backend warm 24/7     │
├─────────────────────────┼──────────────────────┼───────────────────────┤
│ Account Ownership       │ 🚪 Project lost when │ ✅ Deploy via shared  │
│                         │ student graduates    │ department email:     │
│                         │                      │ cse-dept@jnnce.ac.in  │
└─────────────────────────┴──────────────────────┴───────────────────────┘
```

---

## 2. Recommended Permanent Zero-Cost Architecture

```
                    [ Public Visitors / Students / Faculty ]
                                       │
                                       ▼
                     ┌───────────────────────────────────┐
                     │   Cloudflare DNS & Global CDN     │
                     │ • Unlimited free web bandwidth    │
                     │ • Custom college domain SSL       │
                     │ • Enterprise DDoS protection      │
                     └─────────────────┬─────────────────┘
                                       │
                    ┌──────────────────┴──────────────────┐
                    ▼                                     ▼
     ┌─────────────────────────────┐       ┌─────────────────────────────┐
     │  Cloudflare Pages / Render  │       │   Cloudflare R2 Storage /   │
     │  Static Site (Frontend)     │       │   Cloudinary / Google Drive │
     │ • 100% Free Forever         │       │ • 10 GB permanent free tier │
     │ • Zero spin-down delays     │       │ • Zero egress bandwidth fees│
     │ • Edge cached worldwide     │       │ • PDFs, photos, certificates│
     └──────────────┬──────────────┘       └──────────────┬──────────────┘
                    │                                     │
                    │ REST API                            │ Pre-signed URLs /
                    ▼                                     │ Public CDN
     ┌─────────────────────────────┐                      │
     │ Render.com Web Service      │                      │
     │ (Node.js Backend)           │                      │
     │ • 750 free instance hrs/mo  │                      │
     │ • Kept warm by cron-job.org │                      │
     └──────────────┬──────────────┘                      │
                    │                                     │
                    ▼                                     │
     ┌────────────────────────────────────────────────────┴──────┐
     │ Permanent Free Database Tier (Never Deleted)              │
     │ • Turso (libSQL/SQLite) - 9 GB free, 1B reads/mo forever  │
     │ • OR Neon (Serverless Postgres) - 0.5 GB free forever     │
     │ • OR Cloudflare D1 - 10 GB free, 5M reads/day on CF Edge  │
     │ • OR Litestream to R2 (continuous SQLite WAL sync)        │
     └───────────────────────────────────────────────────────────┘
```

---

## 3. Step-by-Step Deployment Instructions

### Step 1: Institutional Account Setup (Handover Protection)
1. **Create/Use a Departmental Google Account**:
   - Use `hodcse@jnnce.ac.in` or `cse-dept@jnnce.ac.in` (NOT a personal student Gmail).
2. **Create a Departmental GitHub Organization**:
   - e.g., `https://github.com/jnnce-cse/cosmosphere`
   - Grant repository Owner/Admin permissions to the HOD and permanent faculty coordinators.

---

### Step 2: Deploy Frontend on Cloudflare Pages (Free Forever)

Cloudflare Pages hosts Vite applications permanently with **zero cold-start delay**, **unlimited bandwidth**, and **automatic HTTPS**.

1. Log into [Cloudflare Dashboard](https://dash.cloudflare.com/) using the department account.
2. Navigate to **Workers & Pages** > **Create application** > **Pages** > **Connect to Git**.
3. Select the `cosmosphere` repository.
4. Configure the build parameters:
   - **Framework preset**: `Vite`
   - **Root directory**: `client`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
5. Add Environment Variables under **Settings** > **Environment variables**:
   ```ini
   VITE_API_URL=https://cosmosphere-api.onrender.com/api/v1
   ```
6. Click **Save and Deploy**. Cloudflare provides a permanent free subdomain:
   `https://cosmosphere-jnnce.pages.dev`
   *(Optional: You can link a custom domain like `cosmos.jnnce.ac.in` under Custom Domains for free).*

---

### Step 3: Set Up the Permanent Database (Never Use Render Postgres)

Choose one of these zero-cost database backends:

#### Option A: Turso (Distributed SQLite Cloud) — Recommended
- **Why**: Uses the exact SQLite schema and queries already running in COSMOSPHERE.
- **Free Tier**: 9 GB storage, 500 databases, 1 Billion reads/month, **no expiration date**.
1. Sign up at [turso.tech](https://turso.tech/) using the department GitHub account.
2. Create a database:
   ```bash
   turso db create cosmosphere-prod
   turso db show --url cosmosphere-prod
   turso db tokens create cosmosphere-prod
   ```
3. Set `DATABASE_URL` and `TURSO_AUTH_TOKEN` in your backend environment variables.

#### Option B: Cloudflare D1 (Edge SQLite)
- **Why**: Native SQLite hosted directly on Cloudflare with zero maintenance.
- **Free Tier**: 10 GB storage, 5M reads/day, 100K writes/day, **never deleted**.

#### Option C: Litestream Continuous Sync to Cloudflare R2
- If running local SQLite on Render, run **Litestream** as the entrypoint process:
  - Litestream automatically streams every SQLite WAL transaction to a Cloudflare R2 bucket (`cosmosphere-db-backup`).
  - When the Render container boots or restarts, Litestream automatically restores the latest SQLite snapshot from R2 before launching the Node server.

---

### Step 4: Deploy Backend on Render.com (Free Web Service)

Render provides 750 free instance hours per month, sufficient to keep a single web service running 24/7 for free.

1. Sign up at [Render.com](https://render.com/) using the department GitHub account.
2. Click **New +** > **Web Service** and connect the `cosmosphere` repository.
3. Configure the service:
   - **Name**: `cosmosphere-api`
   - **Region**: Singapore or Frankfurt (fastest for India)
   - **Branch**: `main`
   - **Root Directory**: `server`
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
   - **Instance Type**: `Free`
4. Set Environment Variables under the **Environment** tab:
   ```ini
   NODE_ENV=production
   PORT=10000
   JWT_SECRET=super_secret_jnnce_cosmos_key_min_64_characters_random
   CLIENT_URL=https://cosmosphere-jnnce.pages.dev
   DISABLE_DEV_AUTH=true
   MAX_UPLOAD_SIZE_MB=50
   
   # Media / External Storage (Cloudflare R2 or Cloudinary)
   R2_ACCOUNT_ID=your_cloudflare_account_id
   R2_ACCESS_KEY_ID=your_r2_access_key
   R2_SECRET_ACCESS_KEY=your_r2_secret_key
   R2_BUCKET_NAME=cosmosphere-media
   ```
5. Click **Create Web Service**. Your API will be live at `https://cosmosphere-api.onrender.com`.

---

### Step 5: Prevent Inactivity Sleep (Eliminate 50-Second Cold Starts)

Render free instances spin down after 15 minutes of inactivity. To prevent cold starts:

1. Register for a free account at [cron-job.org](https://cron-job.org/) (or [UptimeRobot.com](https://uptimerobot.com/)).
2. Create a new recurring cron job:
   - **Title**: `COSMOSPHERE API Keep-Alive`
   - **URL**: `https://cosmosphere-api.onrender.com/api/health`
   - **Execution Schedule**: Every **10 minutes** (24/7).
   - **HTTP Method**: `GET`
3. Result: The Render container receives a lightweight health check ping every 10 minutes, keeping the instance warm. When a student or professor visits the site, response times are immediate with **zero cold-start delay**.

---

### Step 6: File & Media Storage (Cloudflare R2 / Cloudinary)

Because Render free instances have ephemeral disks, file uploads must be hosted externally:

#### 1. Cloudflare R2 (10 GB Free Storage, Zero Egress Fees):
- Used for storing large PDF magazine issues, digital certificates, and student ID attachments.
- S3-compatible API: requires `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME`.

#### 2. Cloudinary (25 GB Free Monthly Credits):
- Ideal for retrospective event photos, student profile pics, and article cover thumbnails.
- Automatically handles WebP compression and dynamic responsive resizing.

#### 3. Departmental Google Drive:
- Faculty coordinators can continue uploading magazine issues to the shared CSE Department Google Drive folder.
- COSMOSPHERE stores the direct view/download link, allowing readers to view issues directly on Google Drive without consuming cloud bandwidth.

---

## 4. Production Launch Checklist for Coordinators

- [ ] **1. HOD First Sign-in**:
  - Visit `https://cosmosphere-jnnce.pages.dev/login`.
  - Sign in with:
    - **Email**: `hodcse@jnnce.ac.in`
    - **Password**: `admin123`
  - Immediately change password in **Profile Settings**.
- [ ] **2. Assign Faculty Coordinators**:
  - Under **Faculty Directory**, select teaching staff and assign `faculty_coordinator` permissions.
- [ ] **3. Import Student Roster**:
  - Coordinators upload departmental `.xlsx` spreadsheets section-wise.
  - Students can immediately perform self-service onboarding using their USNs.
- [ ] **4. Verify Keep-Alive**:
  - Confirm `cron-job.org` shows 200 OK responses on `/api/health`.
