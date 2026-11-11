# COSMOSPHERE Localhost Development Guide

This guide provides instructions for setting up, running, and debugging COSMOSPHERE on your local machine (Windows, macOS, or Linux).

---

## 1. System Prerequisites

Ensure the following runtimes and tools are installed:
- **Node.js**: v20.x or v22.x LTS (v18.0+ supported)
  - Verify with: `node -v`
- **npm**: v9.x or v10.x
  - Verify with: `npm -v`
- **Git**: Installed and available in terminal
- **Operating System**: Windows (PowerShell / CMD), macOS (Zsh / Bash), or Linux

---

## 2. Step-by-Step Local Setup

### Step 1: Clone the Repository
```bash
git clone https://github.com/jnnce-cse/cosmosphere.git
cd cosmosphere
```

### Step 2: Install Dependencies
Run the workspace setup script to install dependencies for both `server` and `client`:
```bash
npm run setup
```
*(Alternatively, you can run `npm install --prefix server && npm install --prefix client`).*

### Step 3: Initialize Database & Seed Real Departmental Data
Run the database migrations and seed script:
```bash
npm run db:setup
```
This executes:
1. Schema migration creating all tables, indexes, and triggers in `server/data/cosmosphere.sqlite`.
2. Seeds real departmental data from **COSMOBIT Issue-5 (May 2026)**:
   - Head of Department (Dr. Jalesh Kumar)
   - Faculty Coordinators (Prof. Chakrapani D S, etc.)
   - Faculty Members (Prof. Manjula G, etc.)
   - 117+ Real CSE Students with USNs, Semesters (1 to 8), and Sections (A, B, C, D)
   - Real events, articles, and attendance logs.

### Step 4: Launch Localhost Development Servers
Run the unified development script:
```bash
npm run dev
```
This starts both services simultaneously:
- **Frontend Client (Vite)**: [http://localhost:5173](http://localhost:5173)
- **Backend API (Hono.js)**: [http://localhost:4000](http://localhost:4000)
- **API Health Check**: [http://localhost:4000/api/health](http://localhost:4000/api/health)

Press `Ctrl + C` in the terminal to terminate both processes cleanly.

---

## 3. Pre-Seeded Local Accounts for Testing

The local database contains accounts pre-configured across all institutional roles:

| Role | Email / Login ID | Password | Access Capabilities |
| :--- | :--- | :--- | :--- |
| **Head of Department (HOD)** | `hodcse@jnnce.ac.in` | `admin123` | Full departmental governance, assign coordinator permissions, view all students & analytics |
| **Faculty Coordinator** | `chakrapani.ds@jnnce.ac.in` | `faculty123` | Event creation (Tech/Cultural/Sports), QR attendance scanner, magazine upload, student bulk `.xlsx` upload, section promotion |
| **Faculty Member** | `manjula.g@jnnce.ac.in` | `faculty123` | Student directory, section-wise filters, On-Duty attendance verification logs |
| **Student (4th Sem)** | `4jn22cs001@jnnce.ac.in` *(or USN `4JN22CS001`)* | `student123` | View departmental journey, register for events, scan attendance QR, view badges & certificates |
| **Super Admin** | `superadmin@jnnce.ac.in` | `admin123` | System audit logs, emergency role recovery, role management |

---

## 4. Port Configuration & Environment Variables

### Backend Configuration (`server/.env`)
Copy `server/.env.example` to `server/.env` if you wish to customize ports:
```ini
PORT=4000
NODE_ENV=development
JWT_SECRET=super_secret_jnnce_cosmos_key_change_in_production
DATABASE_URL=./data/cosmosphere.sqlite
CLIENT_URL=http://localhost:5173
DISABLE_DEV_AUTH=false
MAX_UPLOAD_SIZE_MB=50
```

### Frontend Configuration (`client/.env`)
By default, Vite proxies or connects directly to `http://localhost:4000/api/v1`. If running on custom ports, create `client/.env`:
```ini
VITE_API_URL=http://localhost:4000/api/v1
```

---

## 5. Development Scripts & Testing Commands

All key operations can be executed from the root directory:

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts both Frontend (`:5173`) and Backend (`:4000`) in parallel |
| `npm run dev:server` | Starts only the Backend API with live file watcher (`tsx watch`) |
| `npm run dev:client` | Starts only the Frontend Client with Vite HMR |
| `npm test` | Runs the full Vitest suite (40 tests across 5 test suites) |
| `npm run build` | Compiles server (`tsc`), generates offline fallback manifest, and builds client |
| `npm run build:fallback` | Regenerates static `magazine-archive-fallback.json` from the current database |
| `npm run db:migrate` | Runs database migrations |
| `npm run db:seed` | Resets and re-seeds departmental records |
| `npm run db:setup` | Runs both migrations and seeding sequentially |

---

## 6. Troubleshooting Common Localhost Issues

### Issue A: Port Already in Use (`EADDRINUSE: 4000` or `5173`)
If a previous Node.js process did not exit cleanly:
- **Windows (PowerShell)**:
  ```powershell
  # Find and terminate process on port 4000
  Get-Process -Id (Get-NetTCPConnection -LocalPort 4000).OwningProcess | Stop-Process -Force
  # Find and terminate process on port 5173
  Get-Process -Id (Get-NetTCPConnection -LocalPort 5173).OwningProcess | Stop-Process -Force
  ```
- **macOS / Linux**:
  ```bash
  kill -9 $(lsof -t -i:4000)
  kill -9 $(lsof -t -i:5173)
  ```

### Issue B: SQLite File Lock (`busy` or `locked`)
If you encounter `SqliteError: database is locked`, ensure only one instance of the server is accessing `server/data/cosmosphere.sqlite`. Stop any background instances and re-run `npm run dev`.

### Issue C: CORS Error in Browser Console
If the frontend reports `Network Error` or `Blocked by CORS`:
1. Ensure the backend is running on `http://localhost:4000`.
2. Verify `server/.env` has `CLIENT_URL=http://localhost:5173` (or leave it unset; the server automatically accepts `localhost:5173` in development mode).

---

## 7. Zero-Cost Static Fallback Testing
To test how the frontend operates when the backend is offline:
1. Stop the backend server (`Ctrl + C`).
2. Navigate to [http://localhost:5173/publications](http://localhost:5173/publications).
3. The public magazine reader automatically loads issues and articles from `client/public/data/magazine-archive-fallback.json` without displaying broken errors.
