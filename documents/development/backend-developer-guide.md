# Backend & Database Developer Guide (`backend` + `database`)

Step-by-step guide for ISRO developers adding new backend APIs, tables, stored procedures, RBAC rules, Swagger docs, and Vitest tests in **CanteenMitra (CMS)**.

> **Related Docs:** [Maintainers Guide](maintainers-guide.md) · [Frontend Developer Guide](frontend-developer-guide.md) · [Feature Integration Guide](feature-integration-guide.md) · [Backend Architecture](../architecture/backend-architecture.md) · [Database Architecture](../DATABASE_ARCHITECTURE.md) · [Coding Standards](coding-standards.md)

---

## 1. Folder Structure & Where Each File Goes

```text
cms/
├── database/                           # Primary MySQL 8 database layer
│   ├── schema/                         # Table definitions: <DOMAIN>_SCHEMA.sql (e.g. WALLET_SCHEMA.sql)
│   ├── migrations/                     # Idempotent ALTER/patch scripts for existing live DBs
│   ├── procedures/<domain>/
│   │   ├── read/                       # Read SPs: <DOMAIN>_READ_PROCEDURES.sql
│   │   └── write/                      # Transactional write SPs: <DOMAIN>_WRITE_PROCEDURES.sql
│   ├── seed/                           # SEED_STATUS.sql, SEED_AUTONO.sql, SEED_DATA.sql, etc.
│   ├── events/                         # Scheduled MySQL events (e.g. NOSHOW_EVENT.sql)
│   ├── execution_order.txt             # Schema/seed load order
│   ├── RUN_ALL.sql                     # Full MySQL CLI setup script
│   ├── DROP_ALL.sql                    # Teardown order
│   └── sp_mapping.md                   # Inventory of all stored procedures
│
├── database_sybase/                    # SAP Sybase ASE 16 T-SQL counterpart (for future cutover)
│
└── backend/
    ├── scripts/
    │   ├── run-all-sql.js              # Node DB runner (`npm run db:init`, `npm run db:init:test`)
    │   ├── db-sync.js                  # Sync procedures cleanly (`npm run db:sync`)
    │   └── db-verify.js                # Schema/SP sanity checks (`npm run db:verify`)
    └── src/
        ├── app.js                      # Express pipeline (Helmet, CORS, requestLogger, detectKiosk, Swagger, /api, errorHandler)
        ├── config/
        │   ├── env.js                  # Validated environment config (`DB_DIALECT`: mysql | sybase)
        │   └── swagger.config.js       # OpenAPI tags & swagger-jsdoc scan configuration
        ├── db/
        │   ├── connection.js           # SINGLE DB gateway: exports `callSP`, `withConnection`, `withTransaction`
        │   └── adapters/
        │       ├── mysql.adapter.js    # MySQL2 SP executor + result normalizer `{ firstRow, firstSet, allSets, raw }`
        │       └── sybase.adapter.js   # Sybase ASE ODBC executor (identical return shape)
        ├── middlewares/
        │   ├── auth.middleware.js      # `authenticate`, `optionalAuthenticate`
        │   ├── role.middleware.js      # `authorizeSystemRoles`, `authorizeCanteenRoles`, `authorizeAnyCanteenRole`, `getResourceCanteenId`
        │   ├── validate.middleware.js  # `validate(zodSchema)` -> populates `req.validated`
        │   ├── kioskDevice.middleware.js # `detectKiosk`, `requireKiosk(allowedTypes)`
        │   ├── requestLogger.middleware.js # Structured Pino logging + `X-Correlation-ID`
        │   └── error.middleware.js     # Maps AppError & MySQL/Sybase SQLSTATE '45000' -> HTTP 400/403/404/500
        ├── common/errors/appError.js   # `BadRequestError`, `UnauthenticatedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `DatabaseError`
        ├── utils/
        │   ├── apiResponse.js          # `sendSuccess(res, data, message, statusCode, pagination)`
        │   ├── asyncHandler.js         # Async route wrapper
        │   ├── dateTime.js             # IST helpers (`getTodayIST`, `toMySQLDate`, `isPastCutoff`, etc.)
        │   └── roles.js                # `ROLES`, `STAFF_ROLES`, `canAccessCanteen()`, `hasCanteenRoleFor()`
        ├── docs/
        │   └── <feature>.docs.js       # OpenAPI `@swagger` JSDoc blocks for `/api-docs`
        ├── routes/
        │   └── index.routes.js         # Central API router (`/api/<feature>`)
        ├── test/
        │   ├── setup.js                # Global Vitest beforeAll/afterAll setup against `cms_test_db`
        │   └── testHelpers.js          # `getAuthHeader(loginId)` for RBAC/integration tests
        └── modules/<feature>/          # N-Tier Backend Module
            ├── <feature>.validation.js # Zod schemas (`{ body, params, query }`)
            ├── <feature>.repository.js # ONLY calls `callSP` / `withConnection` / `withTransaction`
            ├── <feature>.service.js    # Business rules, IDOR/RBAC checks, IST validation
            ├── <feature>.controller.js # Reads `req.validated`, `req.user`; returns `sendSuccess(...)`
            ├── <feature>.routes.js     # Attaches auth, RBAC, `validate(...)`, and controller
            └── __tests__/<feature>.test.js # Vitest + Supertest integration & RBAC tests
```

---

## 2. Non-Negotiable Architecture Rules

![Backend Request & Stored Procedure Pipeline](../Diagrams/developers/Backend.png)

*(For production database rollout steps, SP syncing without wiping data, Sybase cutover, and error troubleshooting, see the [Maintainers Guide](maintainers-guide.md).)*

1. **No Raw SQL in Node.js Repositories/Services:** Repositories must **only** invoke stored procedures using `callSP(...)` from `src/db/connection.js`. Never import `pool` in a module repository—keeping all SQL inside stored procedures ensures the future `DB_DIALECT=sybase` switch works cleanly from `connection.js`.
2. **Validate Everything with Zod (`req.validated`):** Controllers must read `req.validated.body`, `req.validated.params`, and `req.validated.query` (populated by `validate(schema)`), never raw `req.body` / `req.params`.
3. **Never Trust Client-Supplied `CANTEENID` Alone on Updates-by-ID:** For `PATCH`/`PUT`/`DELETE /:id`, resolve the owning canteen from the database via `getResourceCanteenId(resourceType, id)` (in `CMSGETRESOURCECANTEEN`) and pass that resolver into `authorizeCanteenRoles([...], resolver)`.
4. **Separate Global vs Canteen Roles:**
   - `SYSADM` is a **system role** (`authorizeSystemRoles("SYSADM")`).
   - `CNTMGR`, `CNTAST`, `CNTSTF` are **canteen-scoped roles** (`authorizeCanteenRoles` / `authorizeAnyCanteenRole`).
5. **IST Timezone Only:** Always use `backend/src/utils/dateTime.js` (`getTodayIST()`, `toMySQLDate()`, etc.)—never `new Date().toISOString().slice(0, 10)` (UTC can be off by a day near midnight IST).
6. **Consistent JSDoc:** Document every repository method with the stored procedure name passed to `callSP(...)`, `@param`, and `@returns` (including `allSets[0]`, `allSets[1]` mappings for multi-result-set SPs).

---

## 3. Worked Example Blueprint (Not Implemented): Grocery Management

Suppose you are adding **Grocery Management** for canteen operators (`CNTSTF`, `CNTAST`, `CNTMGR`):
- **All Canteen Operators (`CNTMGR`, `CNTAST`, `CNTSTF`)** can view canteen stock (`GET /api/grocery?canteenId=1`) and log daily kitchen usage (`POST /api/grocery/items/:itemId/movements` with `MOVETYPE: "OUT"`).
- **Assistant & Manager (`CNTMGR`, `CNTAST`)** can record inward stock receipts (`MOVETYPE: "IN"`) and request stock adjustments (`MOVETYPE: "ADJ"`).
- **Manager Only (`CNTMGR`)** can create/update grocery master items (`POST /api/grocery/items`, `PUT /api/grocery/items/:itemId`) and approve/reject pending stock adjustments (`PATCH /api/grocery/movements/:movementId/approve`).

### 3.1 Step 1 — Database Layer (`database/`)

1. **Schema (`database/schema/GROCERY_SCHEMA.sql`):**
   - Keep the canonical table definitions updated directly:
     - `CMS_GROCERYITEM` (`GROCITEMID`, `CANTEENID` FK → `CMS_CANTEEN`, `ITEMCODE`, `ITEMNAME`, `UNIT` e.g. `KG`/`LTR`/`PCS`, `CURRSTOCK`, `MINSTOCK`, `STATUSID` FK → `CMS_STATUS`, `CREATEDBY`, `CREATEDAT`, `UPDATEDBY`, `UPDATEDAT`).
     - `CMS_GROCERYMOV` (`GROCMOVID`, `GROCITEMID` FK → `CMS_GROCERYITEM`, `CANTEENID`, `MOVETYPE` `'IN'|'OUT'|'ADJ'`, `QTY`, `UNITCOST`, `REMARKS`, `STATUSID`, `ACTIONBY`, `ACTIONAT`, `APPROVEDBY`, `APPROVEDAT`).
   - For existing live/client DBs, apply only the new `CREATE TABLE IF NOT EXISTS` / incremental `ALTER TABLE` statements (never run full teardown/init scripts on production—see the [Maintainers Guide](maintainers-guide.md)).
2. **Stored Procedures:**
   - `database/procedures/grocery/read/GROCERY_READ_PROCEDURES.sql`:
     - `CMSLISTGROCERYITEMS(PCANTEENID, PSTATUSID)`
     - `CMSLISTGROCERYMOV(PCANTEENID, PGROCITEMID, PSTATUSCODE)`
   - `database/procedures/grocery/write/GROCERY_WRITE_PROCEDURES.sql`:
     - `CMSADDGROCERYITEM(...)` — inserts item using `CMSGENAUTO` code generation.
     - `CMSLOGGROCERYMOV(...)` — inside `START TRANSACTION`, locks `CMS_GROCERYITEM ... FOR UPDATE`, blocks negative stock (`SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock for consumption'`), updates `CURRSTOCK` immediately for `'IN'`/`'OUT'` or records `'PEN'` for `'ADJ'`.
     - `CMSAPPGROCERYADJ(PGROCMOVID, PAPPROVEDBY, PREMARKS)` — validates status `'PEN'` and applies adjustment atomically.
   - Extend `CMSGETRESOURCECANTEEN` in `database/procedures/canteen/read/CANTEEN_READ_PROCEDURES.sql` with `'GROCITEM'` and `'GROCMOV'` cases so middleware can resolve `CANTEENID` directly from `:itemId` or `:movementId`.

### 3.2 Step 2 — Backend Module (`backend/src/modules/grocery/`)

```text
backend/src/modules/grocery/
├── grocery.validation.js
├── grocery.repository.js
├── grocery.service.js
├── grocery.controller.js
├── grocery.routes.js
└── __tests__/
    └── grocery.test.js
```

#### 1. Validation (`grocery.validation.js`)
```js
import { z } from "zod";

export const groceryValidation = {
  listItems: z.object({
    query: z.object({
      canteenId: z.coerce.number().int().positive(),
    }),
  }),
  createItem: z.object({
    body: z.object({
      CANTEENID: z.coerce.number().int().positive(),
      ITEMNAME: z.string().trim().min(2).max(100),
      UNIT: z.enum(["KG", "G", "LTR", "ML", "PCS"]),
      MINSTOCK: z.coerce.number().min(0).default(0),
    }),
  }),
  logMovement: z.object({
    params: z.object({ itemId: z.coerce.number().int().positive() }),
    body: z.object({
      MOVETYPE: z.enum(["IN", "OUT", "ADJ"]),
      QTY: z.coerce.number().positive(),
      REMARKS: z.string().trim().max(300).optional().nullable(),
    }),
  }),
  approveAdjustment: z.object({
    params: z.object({ movementId: z.coerce.number().int().positive() }),
    body: z.object({ REMARKS: z.string().trim().max(300).optional().nullable() }).optional(),
  }),
};
```

#### 2. Repository (`grocery.repository.js`)
Always use `callSP` from `../../db/connection.js` and document each SP + return shape:
```js
import { callSP } from "../../db/connection.js";

/**
 * Lists grocery stock items for a canteen via `CMSLISTGROCERYITEMS`.
 *
 * @param {number} canteenId - Target canteen ID.
 * @returns {Promise<Array<Object>>} Grocery item rows.
 */
export const listGroceryItems = async (canteenId) => {
  const { firstSet } = await callSP("CMSLISTGROCERYITEMS", [canteenId, null]);
  return firstSet;
};

/**
 * Logs a stock movement (`IN`, `OUT`, or `ADJ`) via `CMSLOGGROCERYMOV`.
 *
 * @param {Object} payload - Movement parameters.
 * @returns {Promise<Object|null>} Created movement & updated item snapshot (`firstRow`).
 */
export const logGroceryMovement = async ({ itemId, moveType, qty, remarks, userId }) => {
  const { firstRow } = await callSP("CMSLOGGROCERYMOV", [
    itemId,
    moveType,
    qty,
    remarks ?? null,
    userId,
  ]);
  return firstRow;
};
```

#### 3. Service (`grocery.service.js`)
Enforce **operator sub-permissions** (e.g., `CNTSTF` may only log `'OUT'` consumption, whereas `CNTAST` / `CNTMGR` may also log `'IN'` / `'ADJ'`):
```js
import { ForbiddenError } from "../../common/errors/appError.js";
import { ROLES, hasCanteenRoleFor, isSysAdmin } from "../../utils/roles.js";
import * as groceryRepo from "./grocery.repository.js";

/**
 * Records a grocery stock movement while enforcing operator role privileges for that canteen.
 */
export const logMovement = async (itemId, canteenId, data, user) => {
  const isMgrOrAsst =
    isSysAdmin(user) || hasCanteenRoleFor(user, canteenId, ROLES.CNTMGR, ROLES.CNTAST);

  if (data.MOVETYPE !== "OUT" && !isMgrOrAsst) {
    throw new ForbiddenError("Only Canteen Assistants or Managers can record stock receipts or adjustments");
  }

  return await groceryRepo.logGroceryMovement({
    itemId,
    moveType: data.MOVETYPE,
    qty: data.QTY,
    remarks: data.REMARKS,
    userId: user.USERID,
  });
};
```

#### 4. Controller (`grocery.controller.js`)
```js
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/apiResponse.js";
import * as GroceryService from "./grocery.service.js";

/** Handle POST `/api/grocery/items/:itemId/movements` to log grocery stock movement. */
export const logMovementController = asyncHandler(async (req, res) => {
  const { itemId } = req.validated.params;
  const data = await GroceryService.logMovement(
    itemId,
    req.canteenId, // Populated & verified by authorizeCanteenRoles middleware
    req.validated.body,
    req.user
  );
  return sendSuccess(res, data, "Grocery movement recorded", 201);
});
```

#### 5. Routes (`grocery.routes.js`)
```js
import express from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeCanteenRoles, getResourceCanteenId } from "../../middlewares/role.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { STAFF_ROLES, ROLES } from "../../utils/roles.js";
import { groceryValidation } from "./grocery.validation.js";
import {
  listItemsController,
  createItemController,
  logMovementController,
  approveAdjustmentController,
} from "./grocery.controller.js";

const router = express.Router();
const resolveGroceryItemCanteen = (req) => getResourceCanteenId("GROCITEM", req.params.itemId);
const resolveGroceryMovCanteen = (req) => getResourceCanteenId("GROCMOV", req.params.movementId);

router.get(
  "/",
  authenticate,
  authorizeCanteenRoles(STAFF_ROLES),
  validate(groceryValidation.listItems),
  listItemsController
);

router.post(
  "/items",
  authenticate,
  authorizeCanteenRoles([ROLES.CNTMGR]),
  validate(groceryValidation.createItem),
  createItemController
);

router.post(
  "/items/:itemId/movements",
  authenticate,
  authorizeCanteenRoles(STAFF_ROLES, resolveGroceryItemCanteen),
  validate(groceryValidation.logMovement),
  logMovementController
);

router.patch(
  "/movements/:movementId/approve",
  authenticate,
  authorizeCanteenRoles([ROLES.CNTMGR], resolveGroceryMovCanteen),
  validate(groceryValidation.approveAdjustment),
  approveAdjustmentController
);

export default router;
```

### 3.3 Step 3 — Mount Router, Swagger & Tests

1. **Mount in `backend/src/routes/index.routes.js`:**
   ```js
   import groceryRoutes from "../modules/grocery/grocery.routes.js";
   router.use("/grocery", groceryRoutes);
   ```
2. **OpenAPI Docs:** Add `backend/src/docs/grocery.docs.js` and add the `{ name: "Grocery", description: "..." }` tag to `backend/src/config/swagger.config.js`.
3. **Tests (`backend/src/modules/grocery/__tests__/grocery.test.js`):**
   Use `getAuthHeader(...)` from `../../../test/testHelpers.js` (`perm1`, `staff1`, `asst1`, `mgr1`, `mgr2`) to assert:
   - `401` when unauthenticated.
   - `403` when regular employee (`perm1`) hits `/api/grocery`.
   - `403` when `staff1` tries to create an item or log `'IN'`/`'ADJ'` stock, or when `mgr2` (Canteen 3) accesses Canteen 1 items (cross-canteen IDOR guard).
   - `200`/`201` happy paths for `staff1` (`OUT`), `asst1` (`IN` / `ADJ`), and `mgr1` (item create & `ADJ` approve).
   - `400` when Zod validation fails or SP signals insufficient stock (`SQLSTATE '45000'`).

---

## 4. Developer Test Verification (Local `cms_test_db`)

```bash
cd backend
npm test                 # Runs full Vitest + Supertest suite against cms_test_db
```

*(For live deployment archiving, applying updated `.sql` files, and avoiding high-risk DB reset scripts, follow the [Maintainers Guide](maintainers-guide.md).)*
