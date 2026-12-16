# CMS REST API Reference

> **Source of Truth:** Verified directly against `backend/src/app.js`, `backend/src/routes/index.routes.js`, and all 18 route modules under `backend/src/modules/*/*.routes.js`.

---

## 1. Base URLs & Interactive Docs

| Environment | Base API URL | OpenAPI / Swagger Docs |
| :--- | :--- | :--- |
| **Local Backend (`npm run dev`)** | `http://localhost:8080/api` | `http://localhost:8080/api-docs` (`/api-docs.json`) |
| **Frontend Vite Dev Proxy** | `http://localhost:5173/api` -> `:8080/api` | — |
| **Docker Compose (Nginx)** | `http://localhost/api` | `http://localhost/api-docs` |

---

## 2. Authentication, Headers & Rate Limiting

- **Bearer JWT:** Protected routes require `Authorization: Bearer <token>` (verified by `authenticate` in `src/middlewares/auth.middleware.js`). Tokens are signed with `env.JWT_SECRET` (default expiry `8h` in Docker / `1d` in `backend/.env.example`).
- **Role Guards (`src/middlewares/role.middleware.js`):**
  - `SYSADM`: System-level administrator (`SYSTEMROLES` contains `SYSADM`, or root `USERID === 1` / `LOGINID === 'admin'`).
  - `CNTMGR`, `CNTAST`, `CNTSTF`: Canteen-scoped operational roles (`CANTEENROLES`), checked either across any assigned canteen (`authorizeAnyCanteenRole`) or against a resolved resource canteen (`authorizeCanteenRoles`).
  - `detectKiosk` / `optionalAuthenticate`: Global `detectKiosk` resolves `req.kiosk` from client IP against `CMS_KIOSK` (ignoring loopback `127.0.0.1` / `::1`).
- **Standard Request Headers:**
  - `Content-Type: application/json`
  - `X-Correlation-ID` (or `X-Request-ID`): Optional client trace ID; if omitted, the server generates `cms-<uuid>` and echoes `X-Correlation-ID` in the response headers.
  - `X-Canteen-ID`: Active canteen context header sent by the frontend and exposed via CORS.
- **Rate Limiting:** `POST /api/auth/login` is limited to **10 requests per 15-minute window per IP** (`429 Too Many Requests`).

---

## 3. Standard Response Envelopes

Defined in `backend/src/utils/apiResponse.js` and `backend/src/middlewares/error.middleware.js`:

**Success (`sendSuccess`):**
```json
{
  "SUCCESS": true,
  "MESSAGE": "Success",
  "DATA": {},
  "PAGINATION": null
}
```
*(Note: `PAGINATION` is included only when non-null.)*

**Error (`errorHandler` / `sendError`):**
```json
{
  "SUCCESS": false,
  "MESSAGE": "Error description",
  "CORRELATION_ID": "cms-..."
}
```
*(Validation failures and `sendError(..., errors)` may also include `ERRORS`. Duplicate key errors `ER_DUP_ENTRY` return `409`; MySQL `SQLSTATE '45000'` / `ER_SIGNAL_EXCEPTION` errors return `400`.)*

---

## 4. Health, Diagnostics & Meta Endpoints

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Returns service status and `ENVIRONMENT` (`env.NODE_ENV`). |
| `GET` | `/health/db` | Public | Runs `testDbConnection()` (`conn.ping()` / `CALL CMSPING()`). |
| `GET` | `/api-docs` | Public | Swagger UI interactive explorer. |
| `GET` | `/api-docs.json` | Public | Raw OpenAPI 3.0 JSON spec. |
| `GET` | `/api/me` | `authenticate` | Returns decoded `req.user` claims. |
| `GET` | `/api/admin/test` | `authenticate`, `SYSADM` | Verifies `SYSADM` access. |

---

## 5. Domain Endpoints (18 Modules)

### 5.1 Auth (`/api/auth`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Public (Rate-limited) | `loginSchema` | Login with `LOGINID` + `PASSWORD`; returns JWT + user claims. |
| `POST` | `/api/auth/sso` | Public | `ssoLoginSchema` | Returns a CMS session or `REGISTRATION_REQUIRED`, a 15-minute `REGISTRATION_TOKEN`, `EMPLOYEE` and active `CANTEENS` in `DATA`. |
| `POST` | `/api/auth/register` | Registration token in body or Bearer header | `completeSsoRegistrationSchema` | Registers the employee with `DEFAULTCANTEENID` and returns a CMS session (201). |
| `POST` | `/api/auth/rfid` | Public | `rfidLoginSchema` | Authenticate/resolve session via RFID access key (`CMSVALIDATEACCKEY`). |
| `PUT` | `/api/auth/default-canteen` | `authenticate` | `updateDefaultCanteenSchema` | Persist user's `DEFAULTCANTEENID` (`CMSUPDUSERDEFAULTCANTEEN`). |

### 5.2 Common Reference (`/api/common`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/common/status` | `authenticate` | — | List status lookup records (`CMS_STATUS`). |
| `GET` | `/api/common/customer-types` | `authenticate` | — | List customer types (`PRM`, `CNT`, `OCE`, `VIS`, `OFF`). |
| `GET` | `/api/common/autonos` | `authenticate`, `SYSADM` | — | List auto-number sequence configs (`CMS_AUTONOS`). |

*(Note: `GET /api/common/screens` is commented out in `common.routes.js`.)*

### 5.3 Identity (`/api/identity`)
All routes require `authenticate` + `authorizeRoles("SYSADM")`.

| Method | Path | Validation | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/identity/users` | — | List users (`CMSLISTUSER`). |
| `GET` | `/api/identity/roles` | — | List system/canteen roles (`CMSLISTROL`). |
| `GET` | `/api/identity/customers` | — | List customer profiles (`CMSLISTCUST`). |
| `GET` | `/api/identity/users/:userId/roles` | — | Get system & canteen role summary for a user. |
| `POST` | `/api/identity/user-roles` | `assignUserRoleSchema` | Assign a system role to a user. |
| `DELETE` | `/api/identity/user-roles` | `removeUserRoleSchema` | Revoke a system role from a user. |
| `GET` | `/api/identity/canteen-roles/:userId` | — | List canteen-scoped roles for a user. |
| `POST` | `/api/identity/canteen-roles` | `assignCanteenRoleSchema` | Assign a canteen-scoped role (`CNTMGR`, `CNTAST`, `CNTSTF`). |
| `DELETE` | `/api/identity/canteen-roles` | `removeCanteenRoleSchema` | Revoke a canteen-scoped role. |

### 5.4 Canteens & Centers (`/api/canteens`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/canteens/centers` | `authenticate` | — | List ISRO centers (`CMS_CENTER`). |
| `POST` | `/api/canteens/centers` | `authenticate`, `SYSADM` | `createCenterSchema` | Create a new center record. |
| `GET` | `/api/canteens` | `authenticate` | `getCanteensSchema` | List canteens (optional center/filter). |
| `GET` | `/api/canteens/:id` | `authenticate` | `canteenIdParamSchema` | Get canteen details & assigned staff. |
| `POST` | `/api/canteens` | `authenticate`, `SYSADM` | `createCanteenSchema` | Create a canteen facility. |
| `PUT` | `/api/canteens/:id` | `authenticate`, `SYSADM` | `updateCanteenSchema` | Update canteen details. |
| `PATCH` | `/api/canteens/:id/activate` | `authenticate`, `SYSADM` | `canteenIdParamSchema` | Activate a canteen. |
| `DELETE` | `/api/canteens/:id` | `authenticate`, `SYSADM` | `canteenIdParamSchema` | Deactivate a canteen. |

### 5.5 Meal Services (`/api/services`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/services` | `authenticate` | — | List meal services (Breakfast, Lunch, Snacks, Dinner). |
| `GET` | `/api/services/:id` | `authenticate` | `serviceIdSchema` | Get single meal service details. |
| `POST` | `/api/services` | `authenticate`, `CNTMGR` \| `CNTAST` | `createServiceSchema` | Create a meal service. |
| `PUT` | `/api/services/:id` | `authenticate`, `CNTMGR` \| `CNTAST` | `updateServiceSchema` | Update a meal service. |

### 5.6 Master Menu Items (`/api/menu-items`)
All routes require `authenticate` + `authorizeAnyCanteenRole("CNTMGR", "CNTAST")`.

| Method | Path | Validation | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/menu-items` | — | List/search master food items. |
| `GET` | `/api/menu-items/:id` | `menuIdSchema` | Get single menu item details. |
| `GET` | `/api/menu-items/:id/price-readiness` | `priceReadinessSchema` | Check if item has active prices for a target date. |
| `POST` | `/api/menu-items` | `createMenuSchema` | Create master menu item. |
| `PUT` | `/api/menu-items/:id` | `updateMenuSchema` | Update master menu item (writes `CMS_MENUHIST`). |

### 5.7 Dynamic Pricing (`/api/pricing`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/pricing/menu-items/:menuItemId` | `authenticate`, `CNTMGR` \| `CNTAST` | `createItemPriceSchema` | Create Type-2 SCD price version with customer-type rates. |
| `GET` | `/api/pricing/menu-items/:menuItemId` | `authenticate`, `CNTMGR` \| `CNTAST` | `itemPriceHistorySchema` | List historical price versions for an item. |
| `GET` | `/api/pricing/menu-items/:menuItemId/effective` | `authenticate` | `effectiveItemPricesSchema` | Get effective prices across customer types for a date. |
| `GET` | `/api/pricing/menu-items/:menuItemId/effective/:customerTypeCode` | `authenticate` | `effectiveItemPriceSchema` | Get effective price for a single customer type. |
| `PATCH` | `/api/pricing/item-prices/:itemPriceId/deactivate` | `authenticate`, `CNTMGR` \| `CNTAST` | `itemPriceIdSchema` | Deactivate a price band. |

### 5.8 Day Slots (`/api/day-slots`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/day-slots` | `authenticate`, `CNTMGR` \| `CNTAST` \| `CNTSTF` | `listDaySlotsSchema` | List paginated day slots by canteen/service/date range. |
| `GET` | `/api/day-slots/:id` | `authenticate`, `CNTMGR` \| `CNTAST` \| `CNTSTF` | `daySlotIdSchema` | Get day slot details. |
| `POST` | `/api/day-slots` | `authenticate`, `CNTMGR` \| `CNTAST` | `createDaySlotSchema` | Create operational meal slot (`CMSADDSLOT`). |
| `PUT` | `/api/day-slots/:id` | `authenticate`, `CNTMGR` \| `CNTAST` | `updateDaySlotSchema` | Update operational meal slot (`CMSUPDSLOT`). |

### 5.9 Day Menus (`/api/day-menus`)
Canteen-scoped routes resolve `CANTEENID` from `DAYSLOT` via `getResourceCanteenId("DAYSLOT", ...)`.

| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/day-menus/bulk` | `authenticate`, `CNTMGR` \| `CNTAST` | `bulkCreateDayMenuSchema` | Bulk create/publish/submit menus across up to 7 days. |
| `GET` | `/api/day-menus/pending` | `authenticate`, `CNTMGR` | — | List pending/submitted day menus awaiting approval. |
| `GET` | `/api/day-menus/published` | `authenticate` | `publishedMenuSchema` | View published menu for canteen/date/customer type. |
| `GET` | `/api/day-menus/slots/:daySlotId` | `authenticate`, `CNTMGR` \| `CNTAST` (canteen-scoped) | `daySlotParamSchema` | Get day menu workspace for a slot. |
| `PUT` | `/api/day-menus/slots/:daySlotId` | `authenticate`, `CNTMGR` \| `CNTAST` (canteen-scoped) | `replaceDayMenuSchema` | Replace items in a day menu (`CMSREPLACEDMENUITEMS`). |
| `POST` | `/api/day-menus/slots/:daySlotId/submit` | `authenticate`, `CNTMGR` \| `CNTAST` (canteen-scoped) | `daySlotParamSchema` | Submit draft menu for manager approval. |
| `POST` | `/api/day-menus/slots/:daySlotId/approve` | `authenticate`, `CNTMGR` (canteen-scoped) | `approveDayMenuSchema` | Approve and publish day menu. |
| `POST` | `/api/day-menus/slots/:daySlotId/reject` | `authenticate`, `CNTMGR` (canteen-scoped) | `approveDayMenuSchema` | Reject submitted day menu with remarks. |

### 5.10 Menu Templates (`/api/menu-templates`)
All routes require `authenticate` + `authorizeAnyCanteenRole("CNTMGR", "CNTAST")`.

| Method | Path | Validation | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/menu-templates` | `addMenuTemplateSchema` | Create reusable menu template header. |
| `GET` | `/api/menu-templates` | `listMenuTemplatesSchema` | List menu templates by canteen/service. |
| `GET` | `/api/menu-templates/generate-draft` | `generateDraftSchema` | Generate draft suggestions from templates. |
| `GET` | `/api/menu-templates/:id` | `getMenuTemplateSchema` | Get template header and items. |
| `PUT` | `/api/menu-templates/:id` | `updateMenuTemplateSchema` | Update template metadata. |
| `DELETE` | `/api/menu-templates/:id` | `getMenuTemplateSchema` | Deactivate template. |
| `POST` | `/api/menu-templates/:id/details` | `addMenuTemplateDtSchema` | Add dish line item to template. |
| `DELETE` | `/api/menu-templates/details/:dtId` | `removeMenuTemplateDtSchema` | Remove dish line item from template. |
| `GET` | `/api/menu-templates/:id/details` | `getMenuTemplateSchema` | List dish line items in a template. |
| `POST` | `/api/menu-templates/bulk-generate` | `bulkGenerateMenuSchema` | Generate day menus from templates for a date range. |

### 5.11 Holidays (`/api/holidays`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/holidays` | `authenticate` | `listHolidaysSchema` | List facility holidays. |
| `GET` | `/api/holidays/:id` | `authenticate`, `SYSADM` | `getHolidaySchema` | Get holiday details. |
| `POST` | `/api/holidays` | `authenticate`, `SYSADM` | `addHolidaySchema` | Create facility holiday. |
| `PUT` | `/api/holidays/:id` | `authenticate`, `SYSADM` | `updateHolidaySchema` | Update facility holiday. |
| `DELETE` | `/api/holidays/:id` | `authenticate`, `SYSADM` | `getHolidaySchema` | Deactivate holiday. |

### 5.12 Bookings (`/api/bookings`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/bookings/weekly-menu` | `authenticate` | `getWeeklyPublishedMenuSchema` | Fetch weekly published menus, holidays, and existing user bookings. |
| `POST` | `/api/bookings/weekly-batch` | `authenticate` | `createWeeklyBookingBatchSchema` | Create multi-day pre-bookings atomically (`CMSADDBOOKWEEKLY`). |
| `GET` | `/api/bookings/active` | `authenticate` | `getActiveBookingSchema` | Fetch active booking context for customer/canteen/service/date. |
| `GET` | `/api/bookings` | `authenticate` | — | List bookings with filters. |
| `GET` | `/api/bookings/kitchen-prep` | `authenticate`, `CNTMGR` \| `CNTAST` \| `CNTSTF` | `getKitchenPrepSchema` | Aggregated dish preparation quantities (`CMSLISTKITCHENPREP`). |
| `GET` | `/api/bookings/print-report` | `authenticate`, `CNTMGR` \| `CNTAST` \| `CNTSTF` | `getBookingPrintReportSchema` | Printable booking report (`CMSPRINTBOOKINGREPORT`). |
| `GET` | `/api/bookings/resolve/:identifier` | `authenticate`, `CNTMGR` \| `CNTSTF` | — | Resolve booking by booking no, RFID, or login ID. |
| `GET` | `/api/bookings/:id` | `authenticate` | — | Get booking header and line items (`CMSGETBOOK`). |
| `POST` | `/api/bookings` | `authenticate` | `createBookingSchema` | Create single advance booking (`CMSADDBOOK`). |
| `PUT` | `/api/bookings/:id/items` | `authenticate` | `updateBookingItemsBatchSchema` | Batch replace items in active booking (`CMSUPDBOOKITEM`). |
| `POST` | `/api/bookings/:id/items` | `authenticate` | `addBookingItemSchema` | Add an item incrementally to existing booking. |
| `PUT` | `/api/bookings/:id/items/:itemId` | `authenticate` | `updateBookingItemSchema` | Update item quantity incrementally. |
| `PATCH` | `/api/bookings/:id/items/:itemId/cancel` | `authenticate` | `cancelBookingItemSchema` | Soft-cancel an individual booking item. |
| `POST` | `/api/bookings/scan-rfid` | `authenticate`, `CNTMGR` \| `CNTSTF` | `scanRfidSchema` | Scan RFID key at counter. |
| `PATCH` | `/api/bookings/:id/items/:itemId/serve` | `authenticate`, `CNTMGR` \| `CNTSTF` | `serveBookingItemSchema` | Mark single booking item as served (`CMSSERVEBOOKITEM`). |
| `PATCH` | `/api/bookings/:id/cancel` | `authenticate` | `cancelBookingSchema` | Cancel entire booking (`CMSCANCELBOOK`). |
| `PATCH` | `/api/bookings/:id/serve` | `authenticate`, `CNTMGR` \| `CNTSTF` | `serveBookingSchema` | Mark entire booking as served (`CMSSERVEBOOK`). |
| `PATCH` | `/api/bookings/:id/no-show` | `authenticate`, `CNTMGR` \| `CNTSTF` | `noShowBookingSchema` | Mark booking as no-show (`CMSNOSHOWSINGLEBOOK`). |
| `PATCH` | `/api/bookings/kiosk-toggle/:dayMenuId` | `authenticate`, `CNTMGR` \| `CNTSTF` | `toggleKioskSchema` | Toggle `ISKIOSK` availability flag on a day menu item. |

### 5.13 Wallets (`/api/wallets`)
All routes require `authenticate`. Wallet management routes strictly enforce `CNTMGR` (no `SYSADM` bypass); customer read/withdrawal routes permit owning `CNT` / `VIS` / `WALLET_CUST_TYPES` customers.

| Method | Path | Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/wallets/customer-lookup/:identifier` | `CNTMGR` | `walletValidation.customerLookup` | Lookup customer & wallet by employee code, login ID, or ID. |
| `POST` | `/api/wallets` | `CNTMGR` | `walletValidation.createWallet` | Initialize wallet (`CMSADDWALLET`). |
| `POST` | `/api/wallets/topup` | `CNTMGR` | `walletValidation.topupWallet` | Credit wallet (`CMSADDWALLETAMT`). |
| `GET` | `/api/wallets/customer/:customerId` | `CNTMGR` or owner | `walletValidation.fetchWallet` | Get wallet balance & reserved amount. |
| `GET` | `/api/wallets/customer/:customerId/transactions` | `CNTMGR` or owner | `walletValidation.fetchTransactions` | Paginated `CMS_WALLETTRAN` ledger history. |
| `POST` | `/api/wallets/withdraw/request` | Owner (`WALLET_CUST_TYPES`) | `walletValidation.requestWithdrawal` | Submit withdrawal request (`CMSREQWALLETWD`). |
| `POST` | `/api/wallets/withdraw/:walletWdId/approve` | `CNTMGR` (canteen-scoped) | `walletValidation.approveWithdrawal` | Approve & disburse withdrawal (`CMSAPPWALLETWD`). |
| `POST` | `/api/wallets/withdraw/:walletWdId/reject` | `CNTMGR` (canteen-scoped) | `walletValidation.rejectWithdrawal` | Reject withdrawal request (`CMSREJWALLETWD`). |
| `POST` | `/api/wallets/withdraw/:walletWdId/cancel` | `CNTMGR` or owner | `walletValidation.cancelWithdrawal` | Cancel pending withdrawal (`CMSCANWALLETWD`). |
| `GET` | `/api/wallets/withdraw/requests` | `CNTMGR` or owner | `walletValidation.fetchWithdrawals` | List withdrawal requests. |

### 5.14 Walk-In POS (`/api/walkin`)
All routes require `authenticate` + `authorizeAnyCanteenRole("CNTSTF", "CNTMGR", "CNTAST")`.

| Method | Path | Validation | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/walkin/employee-lookup` | `walkinValidation.employeeLookup` | Search employee by code, login ID, or RFID (`CMSWALKINLOOKUPEMP`). |
| `GET` | `/api/walkin/visitor-lookup` | `walkinValidation.visitorLookup` | Search visitor by mobile, name, or card (`CMSWALKINLOOKUPVISITOR`). |
| `POST` | `/api/walkin/register-visitor` | `walkinValidation.registerVisitor` | Register walk-in visitor + wallet + access key (`CMSWALKINREGISTERVISITOR`). |
| `GET` | `/api/walkin/active-menu` | `walkinValidation.activeMenu` | Get active counter menu & tariffs (`CMSWALKINGETACTIVEMENU`). |
| `POST` | `/api/walkin/serve` | `walkinValidation.serveWalkin` | Create & immediately serve walk-in order (`CMSWALKINSERVE`). |

### 5.15 Kiosk Subsystem (`/api/kiosk`)
| Method | Path | Auth / Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/kiosk/devices` | `authenticate`, `SYSADM` | `listKioskDevicesSchema` | List registered kiosk terminals. |
| `POST` | `/api/kiosk/devices` | `authenticate`, `SYSADM` | `registerKioskDeviceSchema` | Register kiosk device (`CMSREGISTERKIOSKDEVICE`). |
| `GET` | `/api/kiosk/devices/telemetry` | `authenticate`, `SYSADM` | — | Fleet telemetry & heartbeat status. |
| `GET` | `/api/kiosk/devices/:id` | `authenticate`, `SYSADM` | `kioskIdParamSchema` | Get single kiosk device details. |
| `PUT` | `/api/kiosk/devices/:id/status` | `authenticate`, `SYSADM` | `updateKioskStatusSchema` | Activate/deactivate kiosk device. |
| `GET` | `/api/kiosk/config` | `detectKiosk` | — | Boot handshake resolving kiosk config by IP. |
| `POST` | `/api/kiosk/heartbeat` | `detectKiosk` | `kioskHeartbeatSchema` | Terminal health heartbeat ping. |
| `POST` | `/api/kiosk/self-service/scan` | `detectKiosk` | `scanSelfServiceSchema` | Self-service RFID scan (`CMSKIOSKSCANSELFSERVICE`). |
| `POST` | `/api/kiosk/scan-self` | `detectKiosk` | `scanSelfServiceSchema` | Legacy alias mapping `PLOGINID` -> `PIDENTIFIER`. |
| `GET` | `/api/kiosk/self-service/services` | `detectKiosk` | `kioskNextDayServicesSchema` | Next-day available meal services. |
| `GET` | `/api/kiosk/self-service/menu` | `detectKiosk` | `kioskNextDayMenuSchema` | Next-day published kiosk menu. |
| `POST` | `/api/kiosk/self-service/book` | `detectKiosk` | `kioskBookSchema` | Create next-day express booking. |
| `GET` | `/api/kiosk/self-service/booking/:bookingId` | `detectKiosk` | — | Fetch booking items for self-service editing. |
| `POST` | `/api/kiosk/self-service/update-booking` | `detectKiosk` | `kioskUpdateBookingSchema` | Update active booking from kiosk. |
| `POST` | `/api/kiosk/self-service/cancel` | `detectKiosk` | `kioskCancelSchema` | Cancel active booking from kiosk. |
| `GET` | `/api/kiosk/counter/current-slot` | `detectKiosk` | — | Active/upcoming serving slot for counter (`CMSKIOSKGETCURRENTSLOT`). |
| `GET` | `/api/kiosk/counter/resolve/:identifier` | `detectKiosk` | — | Resolve today's booking at serving counter. |
| `POST` | `/api/kiosk/counter/serve` | `detectKiosk`, `optionalAuthenticate` | — | Serve booking/item from counter terminal. |
| `POST` | `/api/kiosk/counter/cancel` | `detectKiosk`, `optionalAuthenticate` | — | Staff-override cancel at counter terminal. |
| `POST` | `/api/kiosk/counter/login` | — | — | Staff shift authentication for serving counter. |
| `GET` | `/api/kiosk/counter/canteens` | `detectKiosk` | — | List active canteens for counter selection. |
| `GET` | `/api/kiosk/counter/today-slots` | `detectKiosk` | — | List today's slots for counter selection. |
| `GET` | `/api/kiosk/counter/walkin/customer` | `optionalAuthenticate` | — | Counter walk-in customer lookup. |
| `GET` | `/api/kiosk/counter/walkin/menu` | `optionalAuthenticate` | — | Counter walk-in menu items. |
| `POST` | `/api/kiosk/counter/walkin/serve` | `optionalAuthenticate` | — | Counter walk-in spot serve. |
| `GET` | `/api/kiosk/canteens` | `detectKiosk` | — | List active canteens. |
| `GET` | `/api/kiosk/today-slots` | `detectKiosk` | — | List today's meal slots. |
| `GET` | `/api/kiosk/bootstrap-package` | `detectKiosk` | — | Downlink SQLite cache package (`CMSKIOSKGETBOOTSTRAP`). |
| `POST` | `/api/kiosk/sync-offline` | `detectKiosk` | — | Uplink batch of offline pre-bookings. |
| `POST` | `/api/kiosk/sync-serving` | `detectKiosk` | — | Uplink batch of offline serving/walk-in events. |
| `GET` | `/api/kiosk/system/health` | Public | — | Kiosk subsystem health check. |
| `GET` / `POST` | `/api/kiosk/current-slot`, `/resolve/:identifier`, `/serve` | `detectKiosk` (`optionalAuthenticate` on `/serve`) | — | Legacy aliases for `/counter/*`. |

### 5.16 Official Catering Requests (`/api/official-requests`)
All routes require `authenticate`.

| Method | Path | Guard | Validation | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/official-requests/services` | `authenticate` | `listServicesQuerySchema` | List official catering services & combos. |
| `GET` | `/api/official-requests/services/menu-items` | `authenticate` | — | List `ISOFFSER = 1` dishes for combo building. |
| `GET` | `/api/official-requests/services/:id` | `authenticate` | `idParamSchema` | Get official service details & combos. |
| `POST` | `/api/official-requests/services` | `CNTMGR` | `createServiceSchema` | Create official catering service. |
| `PUT` | `/api/official-requests/services/:id` | `CNTMGR` (canteen-scoped) | `updateServiceSchema` | Update official catering service. |
| `POST` | `/api/official-requests/combos` | `CNTMGR` (canteen-scoped) | `createComboSchema` | Create official meal combo (`CMS_OFFCOMBO`). |
| `PUT` | `/api/official-requests/combos/:id` | `CNTMGR` (canteen-scoped) | `updateComboSchema` | Update official meal combo. |
| `DELETE` | `/api/official-requests/combos/:id` | `CNTMGR` (canteen-scoped) | — | Delete/deactivate official meal combo. |
| `GET` | `/api/official-requests/level-mappings` | `authenticate` | — | List `EMPLEVEL` (`SB01`, `SC`–`SG`) -> `APPRLVL` mappings. |
| `POST` | `/api/official-requests/level-mappings` | `SYSADM` | `levelMappingSchema` | Upsert grade-to-approver mapping. |
| `GET` | `/api/official-requests/approvers` | `authenticate` | — | List eligible approvers for requester level. |
| `POST` | `/api/official-requests/bookings` | `authenticate` | `createBookingSchema` | Submit official catering requisition (`CMSOFFCREATEBOOKING`). |
| `GET` | `/api/official-requests/bookings/my` | `authenticate` | — | List requester's own official bookings. |
| `GET` | `/api/official-requests/bookings/:id` | `authenticate` | `idParamSchema` | Get official booking details & approval history. |
| `PUT` | `/api/official-requests/bookings/:id/resubmit` | `authenticate` | `resubmitBookingSchema` | Resubmit rejected official booking. |
| `GET` | `/api/official-requests/approvals/assigned` | `authenticate` | — | List approvals assigned to current user. |
| `POST` | `/api/official-requests/approvals/:id/action` | `authenticate` | `approverActionSchema` | Approve or reject assigned official request. |
| `GET` | `/api/official-requests/manager/pending` | `CNTMGR` | — | List manager-pending official requests. |
| `POST` | `/api/official-requests/manager/:id/action` | `CNTMGR` (canteen-scoped) | `managerActionSchema` | Manager accept/reject approved official request. |
| `GET` | `/api/official-requests/kitchen-prep/confirmed` | `CNTMGR` \| `CNTAST` \| `CNTSTF` | `kitchenConfirmedQuerySchema` | List confirmed official catering events. |
| `GET` | `/api/official-requests/kitchen-prep/summary` | `CNTMGR` \| `CNTAST` \| `CNTSTF` | `kitchenPrepSummaryQuerySchema` | Aggregated dish summary for official events. |
| `PUT` | `/api/official-requests/kitchen-prep/bookings/:id/fulfillment` | `CNTMGR` \| `CNTAST` \| `CNTSTF` (canteen-scoped) | `updateFulfillmentSchema` | Update official booking fulfillment status. |
| `PUT` | `/api/official-requests/kitchen-prep/dishes/prep-status` | `CNTMGR` \| `CNTAST` \| `CNTSTF` (canteen-scoped) | `updateDishPrepSchema` | Update dish prep status (`PENDING`/`COOKING`/`READY`). |

### 5.17 Reports (`/api/reports`)
All routes require `authenticate` + `authorizeAnyCanteenRole("CNTMGR", "CNTAST")`.

| Method | Path | Validation | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/kitchen-summary` | `getKitchenSummarySchema` | Aggregated kitchen prep counts by slot & customer type. |
| `GET` | `/api/reports/monthly-payroll` | `getMonthlyPayrollSchema` | Monthly payroll deduction totals (`CMSREPORTMONTHLYPAYROLL`). |
| `GET` | `/api/reports/monthly-payroll/:customerId` | `getEmployeePayrollBreakdownSchema` | Itemized monthly breakdown for a single employee. |

### 5.18 Analytics & Charts (`/api/charts`)
All routes require `authenticate` and validate query params (`startDate`, `endDate`, optional `canteenId`, plus `limit` on `/top-items`).

| Method | Path | Stored Procedure |
| :--- | :--- | :--- |
| `GET` | `/api/charts/booking-trend` | `CMSCHARTBOOKINGTREND` |
| `GET` | `/api/charts/channel-mix` | `CMSCHARTCHANNELMIX` |
| `GET` | `/api/charts/fulfillment-funnel` | `CMSCHARTFULFILLMENTFUNNEL` |
| `GET` | `/api/charts/customer-type-split` | `CMSCHARTCUSTOMERTYPESPLIT` |
| `GET` | `/api/charts/wallet-flow` | `CMSCHARTWALLETFLOW` |
| `GET` | `/api/charts/withdrawal-status` | `CMSCHARTWITHDRAWALSTATUS` |
| `GET` | `/api/charts/top-items` | `CMSCHARTTOPITEMS` |
| `GET` | `/api/charts/service-demand` | `CMSCHARTSERVICEDEMAND` |
| `GET` | `/api/charts/peak-hours` | `CMSCHARTPEAKHOURS` |
| `GET` | `/api/charts/capacity-utilization` | `CMSCHARTCAPACITYUTIL` |
| `GET` | `/api/charts/official-pipeline` | `CMSCHARTOFFICIALPIPELINE` |
| `GET` | `/api/charts/kiosk-usage` | `CMSCHARTKIOSKUSAGE` |
