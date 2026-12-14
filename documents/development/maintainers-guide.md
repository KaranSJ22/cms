# CMS Maintainers Guide (`Frontend`, `Backend`, `Database` & `Kiosk`)

Operational maintenance handbook for ISRO engineers maintaining **CanteenMitra (CMS)** in production—covering UI copy/theme edits, role changes, backend troubleshooting, and zero-data-loss database deployments.

> **Related Docs:** [Frontend Developer Guide](frontend-developer-guide.md) · [Backend Developer Guide](backend-developer-guide.md) · [Feature Integration Guide](feature-integration-guide.md) · [Developer Setup](setup.md) · [Coding Standards](coding-standards.md)

---

## 1. Frontend Maintenance (`frontend/cms-frontend` & `kiosk/frontend`)

Most day-to-day UI updates only require editing **two centralized files**:

| Change Needed | Exact File & Key |
|---|---|
| Change a page's title, subtitle, badge pill, or browser tab `<title>` | `frontend/cms-frontend/src/config/siteContent.js` → `PAGE_HEADERS['<pageKey>']` |
| Change sidebar category header or navigation tab label | `frontend/cms-frontend/src/config/siteContent.js` → `NAV_CONTENT.CATEGORY_LABELS` / `TAB_LABELS` |
| Change ISRO / HSFC header text, logo path, SSO wording, or footer credit | `frontend/cms-frontend/src/config/siteContent.js` → `ORG_BRANDING` |
| Change status pill text (`Active`, `Served`, `Pending`, `Rejected`, etc.) | `frontend/cms-frontend/src/config/siteContent.js` → `STATUS_LABELS` |
| Change brand colors, fonts (`--font-grotesk`, `--font-inter`), buttons, cards, or inputs globally | `frontend/cms-frontend/src/index.css` → `@theme` and `@layer components` (`.cms-*`) |
| Change kiosk terminal labels / prompts | `kiosk/frontend/src/config/kioskContent.js` (`KIOSK_CONTENT`) |
| Change kiosk terminal theme tokens / card classes | `kiosk/frontend/src/index.css` (`@theme` and `.kiosk-*`) |
| Show/hide a route for a role or change default landing page | `frontend/cms-frontend/src/routes/AppRoutes.jsx` (`<ProtectedRoute>`) + `src/routes/routeConfig.js` (`getDefaultTab`) |
| Register a new sidebar Heroicon | Import icon in `frontend/cms-frontend/src/components/layout/AppSidebar.jsx` and add it to `ICON_MAP` |

### Rebuild After Frontend or Kiosk Edits
```bash
# Main Web Portal
cd frontend/cms-frontend
npm run lint
npm run build

# Touch Kiosk UI (outputs directly into kiosk/agent/public/)
cd ../../kiosk/frontend
npm run build
```

---

## 2. Production Database & Release Maintenance (`database/`)

> [!CAUTION]
> **Avoid Automated Reset/Drop DB Scripts in Production:** NEVER run `npm run db:init`, `npm run db:run-all`, `npm run db:drop`, `RUN_ALL.sql`, or `DROP_ALL.sql` on a live/client database (`CMS_DB`). They drop existing tables and wipe data. Those scripts exist only for isolated local/test (`cms_test_db`) resets.

### 2.1 Release Archiving & Backup Practice
Because deployments are managed directly without GitHub/CI:
1. **Archive the previous release:** Before rolling out changes, zip the previous stable build (`backend/`, `frontend/`, `database/`, `kiosk/`) and store the archive in a separate backup directory/location per client requirements.
2. **Back up the live database:** Take a `mysqldump` snapshot before applying any SQL changes.
3. **Keep canonical SQL files updated:** Always update the source `.sql` files in `database/schema/` and `database/procedures/` so the release folder always reflects the exact current database state.

### 2.2 Applying Stored Procedure & Schema Changes on Live DBs
- **Stored Procedures (`database/procedures/`):**
  1. Update the target `.sql` file under `database/procedures/<domain>/(read|write)/` (and its Sybase counterpart under `database_sybase/procedures/` if targeting Sybase).
  2. Apply only the modified procedure script directly in the MySQL client (or run `npm run db:sync -- <FILE_NAME>` from `backend/`, which only drops/recreates procedures without touching tables or data).
- **Schema / Table Changes (`database/schema/` & `database/migrations/`):**
  1. Update the canonical `database/schema/<DOMAIN>_SCHEMA.sql` file so fresh installs remain accurate.
  2. On an existing client DB, execute **only** the minimal incremental `CREATE TABLE IF NOT EXISTS` / `ALTER TABLE` SQL statement (optionally saved under `database/migrations/<YYYY_MM_DD>_<feature>.sql` without hardcoded `USE cms_db;`).
- **Read-only inventory check:** `npm run db:verify` inside `backend/` inspects table and procedure counts without modifying data.

*(Note: `database/sp_mapping.md` is an optional manual reference and is not read by runtime code.)*

### 2.3 Switching Database Dialect (MySQL → SAP Sybase ASE)
All repositories route through `backend/src/db/connection.js` (`callSP`, `withConnection`, `withTransaction`).
- Dialect selection is controlled in `backend/src/config/env.js` via `DB_DIALECT` (`mysql` | `sybase`).
- Adapter implementations live in `backend/src/db/adapters/mysql.adapter.js` and `backend/src/db/adapters/sybase.adapter.js`.
- Before cutting over to `DB_DIALECT=sybase`, verify all multi-result-set SPs have single-set or compatible Sybase procedures in `database_sybase/` (see [Multi-Result-Set SP Migration Plan](../database/multi-rs-sp-migration-plan.md)).

---

## 3. Backend Maintenance & Troubleshooting (`backend/src/`)

| Symptom / Task | Where to Check & How to Fix |
|---|---|
| HTTP `400` returned on a valid-looking API call | Check Zod schema in `<feature>.validation.js` (`validate()` rejects missing/invalid fields) or check `SIGNAL SQLSTATE '45000'` inside the called stored procedure (`error.middleware.js` maps SQLSTATE `45000` to HTTP `400`). |
| HTTP `403` on a canteen-scoped route | Check `authorizeCanteenRoles([...], resolver)` in `<feature>.routes.js` and confirm the user's `CMS_CANTEENROLE` record matches the target `CANTEENID` resolved by `CMSGETRESOURCECANTEEN` (`CANTEEN_READ_PROCEDURES.sql`). |
| HTTP `403` on a kiosk route (`/api/kiosk/self-service/*`, `/api/kiosk/counter/*`) | Requests must come from a registered, active kiosk IP (`CMS_KIOSK`). If a kiosk IP was just added/updated in DB, wait up to `2` minutes for `kioskCache` in `kioskDevice.middleware.js` or restart backend / call `clearKioskCache()`. |
| Updating canteen scoping for a child entity ID | Add an `ELSEIF PRESOURCETYPE = '<TYPE>'` branch in `CMSGETRESOURCECANTEEN` inside `database/procedures/canteen/read/CANTEEN_READ_PROCEDURES.sql` and run `npm run db:sync -- CANTEEN_READ_PROCEDURES`. |
| Changing backend date/cutoff rules | Update service/SP logic using `backend/src/utils/dateTime.js` (`getTodayIST`, `isPastCutoff`, etc.)—never `new Date().toISOString().slice(0, 10)`. |
| Keeping Vitest tests deterministic | Never overwrite production stored procedures inside `backend/src/test/setup.js`. Keep SP definitions in `database/procedures/` and refresh the isolated test DB with `npm run db:init:test`. |
| Hiding Swagger API docs (`/api-docs`, `/api-docs.json`) in production | Ensure `NODE_ENV=production` is set in the production `.env`; `backend/src/app.js` skips mounting Swagger UI/JSON when `env.NODE_ENV === "production"`. |

### Post-Maintenance Verification (Non-Destructive for Live DB)
```bash
# Run backend tests strictly against isolated cms_test_db
cd backend
npm run db:init:test     # Resets cms_test_db ONLY (check vitest.config.js uses DB_NAME=cms_test_db)
npm test                 # Runs full Vitest + Supertest suite
```
