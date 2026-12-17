# Feature Integration & Handover Roadmap

End-to-end overview for ISRO engineering teams extending **CanteenMitra (CMS)** across the database, backend API, web portal, and edge kiosk layers.

> **Specialized Handbooks:**
> - **Adding Frontend Pages & UI:** [Frontend Developer Guide](frontend-developer-guide.md)
> - **Adding Backend APIs & Stored Procedures:** [Backend Developer Guide](backend-developer-guide.md)
> - **Live Deployment, Archiving & Troubleshooting:** [Maintainers Guide](maintainers-guide.md)
> - **Code Style & Naming Rules:** [Coding Standards](coding-standards.md)
> - **Environment Setup & Architecture:** [Developer Setup](setup.md) · [Backend Architecture](../architecture/backend-architecture.md) · [Frontend Architecture](../architecture/frontend-architecture.md) · [Database Architecture](../DATABASE_ARCHITECTURE.md)

---

## 1. End-to-End Feature Flow

![End-to-End Feature Integration Flow](../Diagrams/developers/feature_integration.png)

Every full-stack feature in CMS connects up to four layers:

```text
Database (database/) ─▶ Backend API (backend/src/) ─▶ Web Portal (frontend/cms-frontend/src/)
                                                   └─▶ Edge Kiosk (kiosk/agent/ & kiosk/frontend/)
```

**Core architectural invariants:**
1. **Stored Procedure Boundary:** All database queries and writes live in `database_sybase/procedures/<domain>/` and are called exclusively via `callSP(...)` / `withTransaction(...)` in `backend/src/db/connection.js`.
2. **Two-Tier RBAC:** Separate global **System Roles** (`SYSADM`) from **Canteen-Scoped Roles** (`CNTMGR`, `CNTAST`, `CNTSTF`) and **Customer Types** (`PRM`, `CNT`, `OCE`, `VIS`).
3. **IST Timezone Discipline:** All backend date/cutoff logic must use `backend/src/utils/dateTime.js` (`getTodayIST()`, `isPastCutoff()`, etc.).
4. **Upper-Case Wire Envelope:** API responses use `{ SUCCESS, MESSAGE, DATA, PAGINATION? }` (`sendSuccess`) with uppercase DTO field names (`CANTEENID`, `BOOKID`, `STATUSID`).
5. **Centralized Frontend Copy & Theme:** Static titles/branding live in `frontend/cms-frontend/src/config/siteContent.js`, and Tailwind v4 `@theme` tokens + `.cms-*` component classes live in `frontend/cms-frontend/src/index.css`.

---

## 2. Where to Follow Each Step

| Layer | Where to Go |
|---|---|
| **1. Database Tables & Stored Procedures** | Keep `database_sybase/schema/*.sql` and `database_sybase/procedures/**/*.sql` updated directly (see [Backend Developer Guide](backend-developer-guide.md)). For live deployment & release zip archiving, see [Maintainers Guide](maintainers-guide.md). |
| **2. Backend API Module** | Create `backend/src/modules/<feature>/` (`validation`, `repository`, `service`, `controller`, `routes`, `__tests__`), mount in `src/routes/index.routes.js`, and document in `src/docs/<feature>.docs.js` (see [Backend Developer Guide](backend-developer-guide.md)). |
| **3. Web Portal Page & Navigation** | Create `frontend/cms-frontend/src/features/<feature>/`, add header/nav copy in `src/config/siteContent.js`, and wire `AppRoutes.jsx` + `routeConfig.js` (see [Frontend Developer Guide](frontend-developer-guide.md)). |
| **4. Edge Kiosk Integration (if offline/terminal needed)** | See Section 3 below. |

---

## 3. Edge Kiosk Integration (If Applicable)

![Kiosk Offline & Sync Workflow](../Diagrams/developers/kiosk.png)

Only required if a feature must work on Raspberry Pi self-service or counter terminals:
1. **Central API (`backend/src/modules/kiosk/`):**
   - Extend `CMSKIOSKGETBOOTSTRAP` and `bootstrapPackageController` if the kiosk needs new offline master data.
   - Add an idempotent handler (`offlineUuid` / `eventUuid` check) in `kiosk.service.js` (`syncOffline` / `syncServingEvents`) if the kiosk submits new offline transactions.
2. **Local Edge Agent (`kiosk/agent/`):**
   - Update `kiosk/agent/src/db/schema.sql` for local SQLite cache/outbox tables.
   - Add module files under `kiosk/agent/src/modules/` and register them in `kiosk/agent/src/routes/index.routes.js`.
   - Wire downlink cache updates or uplink sync into `kiosk/agent/src/modules/sync/sync.service.js` and `sync.worker.js`.
3. **Kiosk Touch UI (`kiosk/frontend/`):**
   - Keep kiosk copy in `kiosk/frontend/src/config/kioskContent.js` and styles in `kiosk/frontend/src/index.css`.
   - Call `kiosk/frontend/src/api/kioskApi.js` (targets local agent `:5000`), then run `npm run build` inside `kiosk/frontend/` (outputs directly to `kiosk/agent/public/`).

---

## 4. Handover Checklist

1. **Archive & Database:** Zip the previous release version to backup storage, keep `database/schema/*.sql` and `database/procedures/**/*.sql` updated, and apply only the required SQL updates on client DBs (see [Maintainers Guide](maintainers-guide.md)).
2. **Tests & Builds:**
   - `cd backend && npm test` (against `cms_test_db`)
   - `cd frontend/cms-frontend && npm run lint && npm run build`
   - `cd kiosk/frontend && npm run build` *(if kiosk UI changed)*
3. **API & Workflow Docs:** Verify Swagger UI at `http://localhost:8080/api-docs` and update `documents/api/api-reference.md` or `documents/workflows/business-workflows.md` if APIs or workflows changed.
