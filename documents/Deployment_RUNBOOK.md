# CMS Production Deployment Guide (3-Phase Setup)

0. **Phase 0 — Repo Clone** git clone -b migration https://github.com/KaranSJ22/cms.git 
1. **Phase 1 — Database** (2 master SQL files + 1 minimal seed file)
2. **Phase 2 — Backend** (Node.js + PM2 + Sybase ODBC)
3. **Phase 3 — Frontend & Onboarding** (React build + Nginx + SSO / Admin setup)

---

## Pre-Step 

```bash
# Backend production dependencies (compiles bcrypt and odbc for Rocky Linux)
cd backend
npm ci --omit=dev

# Frontend build dependencies
cd ../frontend/cms-frontend
npm ci
```



---

## Phase 1 — Database Setup (Sybase ASE 16)

All three files below have **one `USE cowaa` statement at the very top**. Change `cowaa` on that first `USE` line if database name differs (note that `CMS_VEMP` reads tables `cowaa.VIAD_EMPLOYEE` and `cowaa.TBAD_EMPPHONENUMBER`).

1. **Create all schemas, triggers, and `CMS_VEMP` view:**
   ```bash
   isql -U <db_user> -P "<db_pwd>" -S <sybase_server> -w 1000 -i database_sybase/schema/RUN_ALL_SCHEMA.sql
   ```
2. **Create all stored procedures:**
   ```bash
   isql -U <db_user> -P "<db_pwd>" -S <sybase_server> -w 1000 -i database_sybase/procedures/RUN_ALL_PROCEDURES.sql
   ```
3. **Generate a `bcrypt` hash for  `SYSADM` (`admin`) password and inject it into the minimal seed file:**
   ```bash
   cd backend
   HASH=$(node --input-type=module -e "import bcrypt from 'bcrypt'; console.log(await bcrypt.hash('YourStrongAdminPassword', 10));")
   node --input-type=module -e "import fs from 'node:fs'; const p='../database_sybase/seed/SEED_MIN_PROD.sql'; fs.writeFileSync(p, fs.readFileSync(p,'utf8').replace('__SYSADM_BCRYPT_HASH__', process.argv[1]));" "$HASH"
   ```
4. **Run the minimal production seed** (`CMS_STATUS`, `CMS_ROLE`, `CMS_CUSTTYPE`, `CMS_BOOKTYPE`, `CMS_LVLMAP`, `CMS_AUTONOS`, and the `admin` `SYSADM` account):
   ```bash
   cd ..
   isql -U <db_user> -P "<db_pwd>" -S <sybase_server> -w 1000 -i database_sybase/seed/SEED_MIN_PROD.sql
   ```
5. **Insert Center once** *(required before creating canteens)*:
   ```bash
   printf "USE cowaa\nGO\nEXEC dbo.CMSADDCENTER 'HQ', 'Headquarters', 'Main Campus'\nGO\n" | isql -U <db_user> -P "<db_pwd>" -S <sybase_server>
   ```
   *(Optional: run `database_sybase/seed/SEED_HOLIDAYS.sql` if you want pre-loaded national holidays.)*

---

## Phase 2 — Backend Setup (Rocky Linux + PM2)

1. Configure runtime environment variables (see `backend/.env.example` and `backend/src/config/env.js`):
   - `NODE_ENV=production`
   - `PORT=8080`
   - `FRONTEND_URL=https://<intranet-domain>`
   - `DB_DIALECT=sybase`, `DB_HOST=<sybase_host>`, `DB_SERVER=<sybase_server>`, `DB_PORT=5000`, `DB_NAME=cowaa`, `DB_USER=<db_user>`, `DB_PASSWORD=<db_pwd>`
   - `JWT_SECRET=<strong_random_secret>`, `JWT_EXPIRES_IN=5m`
   - `SSO_SECRET_KEY=<16_byte_key_shared_with_your_SSO_server>`
   - `DEFAULT_TEMP_PASSWORD=<initial_temp_password_for_contractors_and_visitors>`
   - `NOSHOW_SWEEP_ENABLED=true`, `NOSHOW_SWEEP_TIME_IST=00:15`, `NOSHOW_SWEEP_USER_ID=1`
   - *(If  `.env` is encrypted on disk, decrypt it into memory and pass those environment variables to PM2.)*
2. Start the backend with PM2 using `backend/ecosystem.config.cjs`:
   ```bash
   cd backend
   pm2 start ecosystem.config.cjs --update-env
   pm2 save
   ```
3. Verify `/health` and `/health/db` both return `200`:
   ```bash
   curl -i http://127.0.0.1:8080/health
   curl -i http://127.0.0.1:8080/health/db
   ```

---

## Phase 3 — Frontend Setup (Offline Build + Nginx)

1. Configure `frontend/cms-frontend/.env`:
   ```env
   VITE_API_BASE_URL=/api
   VITE_SSO_PORTAL_URL=https://<your_organization_sso_portal_url>
   ```
2. Build static assets and deploy to Nginx web root:
   ```bash
   cd frontend/cms-frontend
   npm run build
   sudo mkdir -p /var/www/cms/frontend
   sudo cp -r dist/* /var/www/cms/frontend/
   ```
3. Configure Nginx using `deploy/rocky/cms-nginx.conf` (proxies `/api/` and `/socket.io/` to `127.0.0.1:8080` and serves `/var/www/cms/frontend`):
   ```bash
   sudo cp deploy/rocky/cms-nginx.conf /etc/nginx/conf.d/cms.conf
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

## Post-Setup Flow (SSO, Admin & Staff)

1. **`SYSADM` initial setup**: Log in at `/login` using `admin` and the password you hashed in Phase 1, then:
   - Register active **Canteen(s)** under  Center (**Canteen Facilities**).
   - Create meal services, menu catalog items, and price bands.
   - Manually create & assign **Manager (`CNTMGR`)**, **Assistant (`CNTAST`)**, and **Staff (`CNTSTF`)** roles for each canteen.
   - Add **Contract Employees** (they are forced to change their initial password on first login).
2. **Permanent Employees (SSO)**:
   - Configure  existing SSO application to redirect authenticated employees to `https://<intranet-domain>/sso/callback?token=<encrypted_token>` (encrypted with the shared `SSO_SECRET_KEY`).
   - On first login, the employee selects their default canteen and CMS creates their `CMS_USER`, `CMS_CUSTOMER`, and `CMS_PERMEMP` rows in **one database transaction**.
