# Coding Standards & Repository Conventions

Developer conventions observed across `backend/`, `frontend/cms-frontend/`, `database/`, and `kiosk/`.

---

## 1. Backend Conventions (`backend/src/`)

### 1.1 ESM & N-Tier Module Layout
- **ES Modules only:** `"type": "module"` in `backend/package.json`. Always include `.js` extensions on relative imports.
- **Module structure:** Every domain under `src/modules/<domain>/` separates responsibilities into:
  - `<domain>.routes.js` — Express router, auth/RBAC middleware, `validate(...)` call, controller binding.
  - `<domain>.validation.js` — Zod schemas structured as `{ body, params, query }`.
  - `<domain>.controller.js` — Thin HTTP adapters reading `req.validated`, `req.user`, `req.kiosk` and calling `sendSuccess(...)`.
  - `<domain>.service.js` — Business logic, cutoff/timezone checks, multi-SP orchestration with `withTransaction(...)`.
  - `<domain>.repository.js` — Thin stored-procedure wrappers calling `callSP(...)`.
  - `__tests__/*.test.js` — Vitest integration/unit tests.

### 1.2 Request Handling, Validation & Errors
- **Validate everything at the route boundary:** Use `validate(schema)` (`src/middlewares/validate.middleware.js`) and read parsed inputs from `req.validated`. Never log raw request bodies in validation warnings.
- **No per-controller `try/catch` boilerplate:** Wrap async handlers or use `asyncHandler` (`src/utils/asyncHandler.js`) so thrown errors flow to `errorHandler` (`src/middlewares/error.middleware.js`).
- **Use `AppError` subclasses (`src/common/errors/appError.js`):** `BadRequestError` (400), `UnauthenticatedError` / `UnauthorizedError` (401), `ForbiddenError` (403), `NotFoundError` (404), `ConflictError` (409), `DatabaseError` (500).
- **Standard response envelope (`src/utils/apiResponse.js`):** Return `{ SUCCESS: true, MESSAGE, DATA, PAGINATION? }` via `sendSuccess(...)`.

### 1.3 Database Gateway Boundary
- **Stored procedures only:** Never write inline CRUD SQL inside repositories or services. Always invoke procedures through `callSP(spName, params, executor)` in `src/db/connection.js` (which dispatches to `adapters/mysql.adapter.js` or `adapters/sybase.adapter.js` based on `DB_DIALECT=mysql|sybase`).
- **Sequential multi-SP reads & transactions:** Use `withConnection(async ({ callSP }) => { ... })` when running multiple SP reads sequentially on one connection, and `withTransaction(async ({ callSP }) => { ... })` for multi-SP writes. Never run `Promise.all` on a single connection scope.
- **Error mapping:** MySQL `SIGNAL SQLSTATE '45000'` (`ER_SIGNAL_EXCEPTION`) and Sybase `RAISERROR` (`20000+` / `SQLSTATE 45000`) are treated as operational HTTP `400`; `ER_DUP_ENTRY` is mapped to HTTP `409`.

### 1.4 Timezone (IST) & Logging
- **IST consistency (`src/utils/dateTime.js`):** Always use `getTodayIST()`, `getTomorrowIST()`, `toMySQLDate()`, `toMySQLDateTime()`, `addDaysIST()`, and `isPastCutoff()` (`Asia/Kolkata`, `+05:30`). Avoid raw `new Date().toISOString().slice(0, 10)` which drifts between `00:00` and `05:30` IST.
- **Structured logging (`src/utils/logger.js`):** Use Pino (`req.log` or `logger`) with uppercase context keys (`CORRELATION_ID`, `USERID`, `CUSTOMER_ID`, `KIOSK_ID`, `CANTEEN_ID`). Redacted paths include `req.headers.authorization`, `req.headers.cookie`, `body.PASSWORD`, `body.PASSWORDHASH`, `body.token`, `body.accessToken`.

---

## 2. Frontend Conventions (`frontend/cms-frontend/src/`)

### 2.1 Feature-Driven Architecture
- Co-locate domain UI under `src/features/<domain>/`:
  - `api/` — Axios functions importing the shared client from `src/config/axios.js` (never instantiate separate Axios clients or call `axios` directly inside components).
  - `hooks/` — State, loading/error handling, cart/form orchestration.
  - `components/` — Reusable UI building blocks within the domain.
  - `pages/` — Route entry views lazy-loaded in `src/routes/AppRoutes.jsx`.

### 2.2 Routing, RBAC & Shared UI
- **Route protection:** Wrap protected routes in `<ProtectedRoute allowedRoles={...} requirePermission={...}>` and update `src/routes/routeConfig.js` for sidebar visibility (`SYSTEM` vs `CANTEEN` vs employee/wallet types).
- **Consistent page header:** Use `PageHeader` (`src/components/common/PageHeader.jsx`) at the top of feature pages.
- **Design tokens:** Space Blue (`bg-slate-900` / `bg-blue-900`), ISRO Saffron accent (`bg-orange-500` / `hover:bg-orange-600`), white card surfaces (`bg-white border-slate-200`) on `bg-slate-50` canvas.
- **Linting:** Run `npm run lint` (ESLint flat config in `eslint.config.js` with `react-hooks` and `react-refresh` rules) before committing.

---

## 3. Database & SQL Conventions (`database/`)

### 3.1 Naming & Schema Design
- **Tables:** Uppercase `CMS_<NAME>` (most suffixes `<= 10` characters without underscores, e.g., `CMS_ITMPRICDT`, `CMS_BOOKITMHST`, `CMS_OFFCOMBDT`).
- **Columns:** Uppercase alphanumeric with no underscores (e.g., `CUSTOMERID`, `SERVICEDATE`, `TOTALAMOUNT`). Avoid SQL reserved words (`EMPLEVEL` instead of `LEVEL`, `ACTIONCODE` instead of `ACTION`).
- **Timestamps & Audit:** Milestone and audit timestamps use `...AT` (`CREATEDAT`, `UPDATEDAT`, `BOOKEDAT`, `SERVEDAT`, `CANCELLEDAT`, `NOSHOWAT`); operator columns use `...BY` (`CREATEDBY`, `UPDATEDBY`, `CHANGEDBY`).
- **Status foreign keys:** Reference `CMS_STATUS(STATUSID)`.

### 3.2 Stored Procedures
- **Prefix & Parameters:** Procedures are named `CMS<VERB/DOMAIN>...` with `IN P<PARAMNAME>` parameters (e.g., `IN PCUSTOMERID INT`, `IN PITEMSJSON JSON`).
- **Deployment order:** Register new schema files in `database/execution_order.txt` and `database/RUN_ALL.sql`; register new procedure files in `database/RUN_ALL.sql` and `PREFERRED_PROC_ORDER` in `backend/scripts/run-all-sql.js`.
- **Cross-engine note:** Any stored procedure changes for production must also be evaluated against `database_sybase/` (keep Sybase `VARCHAR` / single-result-set constraints in mind; see [multi-rs-sp-migration-plan.md](../database/multi-rs-sp-migration-plan.md)).
