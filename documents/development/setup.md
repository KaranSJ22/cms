# Developer Environment Setup Guide

Practical setup instructions for running, testing, and debugging the ISRO Canteen Management System (CMS) locally or with Docker.

---

## 1. Prerequisites

| Tool | Required Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | `>= 18.0.0` (v20 LTS recommended) | Backend (`backend/`), Frontend (`frontend/cms-frontend/`), Kiosk Agent (`kiosk/agent/`) |
| **npm** | `>= 10.x` | Dependency management & script execution |
| **MySQL** | `8.0+` (or Docker Engine `24+` + Compose `v2+`) | Central database (`CMS_DB` / `cms_db` and test DB `cms_test_db`) |
| **Python** *(optional)* | `3.10+` | Raspberry Pi RC522 RFID daemon (`kiosk/drivers/rfid_daemon.py`) |
| **k6** *(optional)* | Latest | Load tests under `load_test/` |

---

## 2. Option A: Full Stack via Docker Compose (Fastest)

```bash
docker compose up -d --build
```

Services started (`docker-compose.yml`):
- `cms_db`: MySQL 8.0 exposed on host **`localhost:${MYSQL_PORT:-3307}`** -> container `:3306` (default `DB_NAME=CMS_DB`, root password `RootPassword@123`).
- `cms_init_db`: Runs `node scripts/run-all-sql.js --user=root --password=... --host=db --if-empty` once `cms_db` is healthy.
- `cms_backend`: Express 5 under PM2 on **`http://localhost:${BACKEND_PORT:-8080}`** (logs mounted to `./logs:/app/logs:z`).
- `cms_frontend`: Nginx serving the Vite build on **`http://localhost:${HTTP_PORT:-80}`** with `/api` and `/api-docs` reverse-proxied.

> **Environment Note:** Root `.env.example` contains Sybase ASE 16 placeholders (`SYBASE_PORT=5000`, `DB_DRIVER=Adaptive Server Enterprise`) from ongoing migration work, whereas `docker-compose.yml` and `backend/.env.example` target **MySQL 8.0** (`MYSQL_PORT`, `DB_HOST`, `DB_PORT=3306`, `DB_NAME`).

---

## 3. Option B: Local Development (Backend + Frontend + MySQL)

### Step 1: Start MySQL
Use either a local MySQL 8.0 instance on `3306` or only the Docker DB container:
```bash
docker compose up -d db
# Host port is 3307 by default when using docker-compose.yml
```

### Step 2: Configure & Initialize `backend/`
```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` to match your MySQL instance:
```env
NODE_ENV=development
PORT=8080
FRONTEND_URL=http://localhost:5173
LOG_LEVEL=debug
LOG_DIR=../logs
LOG_RETENTION_DAYS=30

DB_HOST=127.0.0.1
DB_PORT=3306            # Use 3307 if connecting to docker-compose db service
DB_USER=root
DB_PASSWORD=RootPassword@123
DB_NAME=cms_db
DB_SSL=false
DB_CONNECTION_LIMIT=25

JWT_SECRET=dev_local_jwt_secret
JWT_EXPIRES_IN=1d
```

Initialize schema, stored procedures, `EVT_CMS_DAILY_NOSHOW`, and seed data:
```bash
npm run db:run-all      # Full teardown + schema + SPs + event + seed
npm run db:verify       # Verify tables & constraints
npm run dev             # Start backend on http://localhost:8080 (nodemon + pino-pretty)
```

Other helpful DB scripts in `backend/package.json`:
- `npm run db:sync`: Re-deploy stored procedures only (`scripts/db-sync.js`).
- `npm run db:init`: Test DB connection (`scripts/db-init.js`).
- `npm run db:drop`: Drop all objects via `database/DROP_ALL.sql`.

### Step 3: Start Frontend (`frontend/cms-frontend/`)
```bash
cd frontend/cms-frontend
npm install
npm run dev             # Starts Vite on http://localhost:5173
```

`frontend/cms-frontend/vite.config.js` proxies `/api/*` to `http://localhost:8080` automatically, so no custom `.env` is required for local dev against a backend on port `8080`.

Verification commands:
```bash
npm run lint            # ESLint
npm run build           # Production bundle -> dist/
```

---

## 4. Running Backend Tests (Vitest)

Tests live under `backend/src/**/__tests__/**/*.test.js` and run sequentially (`fileParallelism: false`) against **`cms_test_db`** (configured in `backend/vitest.config.js`).

1. Ensure MySQL is running and `backend/.env` has valid `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`.
2. Initialize the isolated test database:
   ```bash
   cd backend
   npm run db:init:test
   ```
3. Run the suite:
   ```bash
   npm test                # Single run (vitest run)
   npm run test:watch      # Watch mode
   ```
4. Tear down the test database if needed:
   ```bash
   npm run db:drop:test
   ```

---

## 5. Kiosk Edge Subsystem (`kiosk/`)

For local kiosk agent & UI development:
```bash
cd kiosk/agent
npm install
npm run db:init         # Initializes local SQLite WAL cache & outbox tables
npm run dev             # Runs local agent on http://localhost:5000
```

For kiosk UI development (`kiosk/frontend/`):
```bash
cd kiosk/frontend
npm install
npm run dev
```

For Raspberry Pi production deployment (`systemd` units `cms-kiosk.service`, `cms-rfid.service`, and `start-kiosk.sh`), see [kiosk/README.md](../../kiosk/README.md) and [kiosk/offline_kiosk_architecture_plan.md](../../kiosk/offline_kiosk_architecture_plan.md).

---

## 6. Seeded Test Accounts

All seeded accounts in `database/seed/SEED_DATA.sql` share the password **`admin123`**:

| Role / Type | Login ID | Password | Primary Surface |
| :--- | :--- | :--- | :--- |
| System Administrator (`SYSADM`) | `admin` | `admin123` | `/kiosk-devices`, `/canteen-facilities`, `/identity`, `/level-mappings`, `/holidays` |
| Canteen Manager (`CNTMGR`) | `mgr1` | `admin123` | `/dashboard`, `/daymenu`, `/pricing`, `/wallet`, `/official-bookings`, `/reports/payroll` |
| Permanent Employee (`PRM`) | `perm1` | `admin123` | `/home`, `/prebooking`, `/mybookings`, `/official-booking`, `/official-approvals` |
