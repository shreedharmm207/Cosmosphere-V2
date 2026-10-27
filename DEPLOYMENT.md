# COSMOSPHERE Deployment & Operations Guide

## 1. Hosting Architecture & Prerequisites
COSMOSPHERE is designed to be lightweight, cost-effective, and deployable on standard Node.js environments (VPS, Railway, Render, Fly.io, or on-premise JNNCE college servers) or serverless environments (Cloudflare Pages + Workers + D1).

### Minimum Server Requirements:
- **CPU:** 1 vCPU
- **RAM:** 512 MB
- **Disk:** 1 GB (SSD recommended for SQLite WAL mode)
- **Runtime:** Node.js v18+ or v20+ / Bun / Cloudflare Workers

---

## 2. Environment Configuration
Copy `.env.example` to `.env` in `server/`:
```bash
cp .env.example .env
```
Populate the environment variables:
- `PORT`: Backend server port (default: 4000)
- `JWT_SECRET`: High-entropy 64-character secret
- `DATABASE_URL`: Path to SQLite database file (e.g. `./data/cosmosphere.sqlite`)
- `CORS_ORIGIN`: Allowed frontend origin URL (e.g. `http://localhost:5173` or production domain)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: For Google Workspace Single Sign-On

---

## 3. Step-by-Step Production Deployment

### Option A: Standard Node.js / Linux Server / VPS
1. **Clone repository:**
   ```bash
   git clone https://github.com/jnnce-cse/cosmosphere.git /var/www/cosmosphere
   cd /var/www/cosmosphere
   ```

2. **Install dependencies and build:**
   ```bash
   npm run setup
   npm run build
   ```

3. **Run database migrations and seed default roles:**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. **Provision the initial institutional Super Admin:**
   ```bash
   npm run admin:provision -- --email="hod.cse@jnnce.ac.in" --name="HOD CSE"
   ```

5. **Run under Process Manager (PM2):**
   ```bash
   pm2 start server/dist/index.js --name "cosmosphere-api"
   ```

6. **Serve Frontend with Nginx:**
   Proxy `/api` to `http://localhost:4000` and serve `client/dist` statically with SPA fallback (`try_files $uri $uri/ /index.html;`).

---

## 4. Administrative Handover & Access Recovery
If an administrator leaves the institution or changes roles:
1. **Access Recovery:**
   Run the CLI utility to promote a new institutional faculty email:
   ```bash
   npm run admin:recover -- --email="new.coordinator@jnnce.ac.in"
   ```
2. **Revocation:**
   In the Admin Dashboard -> Role Management tab, revoke administrative roles from past coordinators.
3. **Audit Inspection:**
   All administrative transitions remain permanently recorded in the Audit Logs table.

---

## 5. Backup & Restoration
- **Backup:**
  SQLite supports safe hot backups while running in WAL mode:
  ```bash
  sqlite3 data/cosmosphere.sqlite ".backup 'backup-$(date +%F).sqlite'"
  ```
- **Restore:**
  Stop the service, replace `cosmosphere.sqlite` with the backup file, and restart the service.
