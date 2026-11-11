# COSMOSPHERE Production Deployment Guide

This document summarizes production deployment options. For the detailed zero-cost walkthrough with step-by-step screenshots and free-tier tips, see [docs/ZERO_COST_DEPLOYMENT.md](file:///d:/Cosmosphere/docs/ZERO_COST_DEPLOYMENT.md).

---

## 1. Zero-Cost Cloud Architecture (Recommended for JNNCE CSE)

| Component | Recommended Free Provider | Free Tier Policy | Why It Works Long-Term |
| :--- | :--- | :--- | :--- |
| **Domain & DNS** | Cloudflare | Free Forever | Unlimited bandwidth, custom domain SSL, enterprise DDoS defense. |
| **Frontend** | Cloudflare Pages *(or Render Static Site)* | Free Forever | 0ms spin-down delay, global Edge CDN, auto-builds from GitHub `main`. |
| **Backend API** | Render.com Web Service | Free (750 hrs/month) | Kept warm 24/7 via free 10-minute ping (`cron-job.org` / `UptimeRobot`). |
| **Database** | Turso (libSQL/SQLite) / Cloudflare D1 / Neon | Free Forever | **Never deleted** (avoids Render Free Postgres 30-day deletion trap). |
| **Media Storage** | Cloudflare R2 / Cloudinary / Google Drive | Free Forever | 10 GB permanent free storage with zero egress bandwidth charges. |

> [!CAUTION]
> **CRITICAL ROADBLOCKS TO AVOID**:
> 1. **NEVER use Render's Free PostgreSQL Database**: Render permanently deletes all database tables and records after 30 days. Use an external permanent free database (Turso, Neon, Supabase, or Cloudflare D1).
> 2. **NEVER save uploads to Render's local disk**: Render compute instances have ephemeral disks wiped on restarts and redeploys. Host files on Cloudflare R2, Cloudinary, or Google Drive.
> 3. **NEVER deploy from personal student accounts**: Always register under a shared institutional department email (`cse-dept@jnnce.ac.in`) so faculty retain permanent ownership after student graduations.

---

## 2. On-Premise Institutional Server (College Data Center)

If hosting directly on JNNCE campus infrastructure:

### Prerequisites:
- Ubuntu Server 22.04 LTS / Debian 12
- Node.js v20+ LTS
- Nginx & PM2

### Quick Deployment Steps:
```bash
# 1. Clone repository
git clone https://github.com/jnnce-cse/cosmosphere.git /var/www/cosmosphere
cd /var/www/cosmosphere

# 2. Install dependencies & compile
npm run setup
npm run build

# 3. Setup database
npm run db:setup

# 4. Start backend with PM2
cd server
pm2 start dist/index.js --name "cosmosphere-api"

# 5. Serve client/dist with Nginx and proxy /api/v1 to http://127.0.0.1:4000
```

---

## 3. Environment Variables Reference

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `4000` | Port for the backend API |
| `NODE_ENV` | Yes | `development` | Set to `production` in live deployments |
| `JWT_SECRET` | Yes | - | High-entropy secret key for signing session tokens (min 64 chars in prod) |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Production URL of the frontend (e.g. `https://cosmosphere-jnnce.pages.dev`) |
| `DATABASE_URL` | No | `./data/cosmosphere.sqlite` | SQLite database file location or Turso/libSQL cloud connection string |
| `DISABLE_DEV_AUTH` | Yes | `false` | Must be `true` in production to prevent bypass logins |
| `MAX_UPLOAD_SIZE_MB`| No | `50` | Maximum upload size threshold for PDFs and images |
| `R2_ACCOUNT_ID` | Optional | - | Cloudflare R2 Account ID for media storage |
| `R2_ACCESS_KEY_ID` | Optional | - | Cloudflare R2 Access Key |
| `R2_SECRET_ACCESS_KEY` | Optional | - | Cloudflare R2 Secret Key |
| `R2_BUCKET_NAME` | Optional | - | Cloudflare R2 Bucket Name for permanent file storage |
