# CanteenMitra (CMS) Business & Operational Workflows

Complete end-to-end operational workflow reference for **System Administrators (`SYSADM`)**, **Canteen Managers (`CNTMGR`)**, **Canteen Assistants (`CNTAST`)**, **Canteen Staff (`CNTSTF`)**, **Permanent Employees (`PRM`)**, **Contract Employees (`CNT`)**, **Other Centre Employees (`OCE`)**, and **Visitors (`VIS`)**.

> **Related Documentation:** [System Overview](../architecture/system-overview.md) · [API Reference](../api/api-reference.md) · [Database Architecture](../DATABASE_ARCHITECTURE.md) · [Production Deployment Runbook](../Deployment_RUNBOOK.md)

---
**Authorization Boundary Summary:**
- **Global System Role (`SYSADM`):** Governs facilities, identity/onboarding, system & canteen role assignments, holiday calendar writes, L1/L2 approver grade mappings, and kiosk fleet registration. Explicitly excluded from canteen wallet financial mutations (`CNTMGR` only).
- **Canteen-Scoped Roles (`CNTMGR`, `CNTAST`, `CNTSTF`):** Every operational query and mutation is scoped to the user's assigned canteen(s) in `CMS_CANTEENROLE` and validated on the backend via `authorizeCanteenRoles` / `getResourceCanteenId`.
- **Customer Types (`CMS_CUSTTYPE`):**
  - `PRM` (Permanent Employee): Authenticated via organizational SSO; billed via monthly payroll recovery (no wallet debit required); eligible to submit/approve Official Catering Requests.
  - `CNT` (Contract Employee) & `VIS` (Visitor): Local login (`MUSTCHANGEPWD = 1` on first login); requires funded prepaid `CMS_WALLET`; subject to contract/visit validity windows (`CMS_CUSTOMER.VALIDFROM` / `VALIDUNTIL`) and synced `CMS_ACCKEY` expiry.
  - `OCE` (Other Centre Employee): Guest tariff tier (`OCE`) for inter-centre dining.

---

## 1. System Administrator (`SYSADM`) Workflows

### 1.1 Sign-In, Role Resolution & Admin Navigation
1. **Authentication:** `SYSADM` signs in at `/login` via local credentials (`POST /api/auth/login`) or SSO (`POST /api/auth/sso`).
   - If `MUSTCHANGEPWD = 1` (e.g., newly provisioned local account), both [auth.middleware.js](../../backend/src/middlewares/auth.middleware.js) and `AppRoutes.jsx` restrict access to `/change-password` (`POST /api/auth/change-password`) until rotated.
2. **Role Loading & Landing:** JWT claims carry `SYSTEMROLES: ["SYSADM"]` and any assigned `CANTEENROLES`. Admins land on **Kiosk Devices** (`kiosk-devices`) by default and navigate across Canteen Facilities, Identity & Role Governance, Approver Levels, Holidays, and Kiosk Fleet.

![SYSADM Sign-In and Navigation](../Diagrams/sysadm/sysadm_sigin_nav.png)

---

### 1.2 Campus Center & Canteen Facility Management
- **Campus Centers (`CMS_CENTER`):** Loaded via `GET /api/canteens/centers` (`POST /api/canteens/centers` / `CMSADDCENTER` creates a center via SQL or API). At least one active center (`STATUSID = 10`) must exist before creating canteens.
- **Canteen Facilities (`CMS_CANTEEN`):**
  1. `SYSADM` opens **Canteen Facilities** (`canteen-facilities`).
  2. **Register Canteen:** Enters unique `CANTEENCODE` (per center), `CANTEENNAME`, `CENTERID`, and optional `LOCATION` → `POST /api/canteens` (`CMSADDCANTEEN`).
  3. **Edit / Activate / Deactivate:** Updates metadata (`PUT /api/canteens/:id` / `CMSUPDCANTEEN`) or toggles active state (`PATCH /api/canteens/:id/activate`, `DELETE /api/canteens/:id`) non-destructively via `STATUSID` (`10 = ACT`, `11 = DIS`).
  4. **Dependency:** At least one active canteen must exist so Permanent Employees can select a default canteen during first-time SSO registration.

![Canteen Facility Management](../Diagrams/sysadm/canteen_facility_management.png)

---

### 1.3 Identity Onboarding & Role Governance
1. **Permanent Employees (`PRM` — HR Master & SSO):**
   - Authoritative employee directory is read from `cowaa.CMS_VEMP` (`VIAD_EMPLOYEE` + `TBAD_EMPPHONENUMBER`).
   - On first SSO redirect to `/sso/callback?token=...`, `POST /api/auth/sso` validates the AES-128-ECB token and runs `CMSCHKEMP`. If `UNREGISTERED`, CMS returns `REGISTRATION_REQUIRED: true` with active `CANTEENS[]` and a 15-minute `REGISTRATION_TOKEN`.
   - When the employee submits their default canteen (`POST /api/auth/register`), `CMSREGPERM` atomically inserts `CMS_USER` (`AUTHPROV = 'SSO'`), `CMS_CUSTOMER`, and `CMS_PERMEMP` in one transaction and issues a full session JWT.
   - `SYSADM` can also search `CMS_VEMP` (`GET /api/identity/employees/search`) and pre-register permanent employees (`POST /api/identity/permanent-employees/pre-register`).
2. **Contract Employees (`CNT`) & Portal Visitors (`VIS`):**
   - Created by `SYSADM` via `POST /api/identity/contract-employees` (`CMSREGCONT`) or `POST /api/identity/visitors` (`CMSREGVIS`).
   - Registration procedures atomically create `CMS_USER` (`MUSTCHANGEPWD = 1`), `CMS_CUSTOMER` (contract dates/default canteen stored here), `CMS_VISITOR` where applicable, a `0.00` balance `CMS_WALLET`, and optional RFID/QR `CMS_ACCKEY` (clamped to `VALIDUNTIL` at `23:59:59`).
   - Updating `VALIDUNTIL` via `CMSUPDCUST` synchronizes active access-key `EXPIRESAT` so expired contractors cannot transact at kiosks or portals.
3. **Role Assignment & Revocation (`SYSADM` only):**
   - **System Roles (`CMS_USERROLE`):** `POST/DELETE /api/identity/user-roles` (`CMSASSIGNCONSROL` / `CMSREMOVECONSROL`).
   - **Canteen-Scoped Roles (`CMS_CANTEENROLE`):** `POST/DELETE /api/identity/canteen-roles` assigns `CNTMGR`, `CNTAST`, or `CNTSTF` scoped to specific `CANTEENID`s with an `ISDEFAULT` canteen flag.

![Identity and Role Governance](../Diagrams/sysadm/identity_governance.png)

---

### 1.4 Holiday Calendar & Official Approver-Level Configuration
- **Holiday Calendar (`CMS_HOLIDAY`):**
  - All authenticated users can read holidays (`GET /api/holidays`), which blocks meal pre-booking on holiday dates.
  - **Only `SYSADM`** can add, edit, or deactivate holidays (`POST /api/holidays`, `PUT /api/holidays/:id`, `DELETE /api/holidays/:id`); `CNTMGR` has read-only access.
- **Approver Level Mappings (`CMS_LVLMAP`):**
  - `SYSADM` maps HR grade codes (`SB01`, `SC`, `SD`, `SE`, `SF`, `SG`) to Official Catering approval tiers (`L1` or `L2`) via `POST /api/official-requests/level-mappings`.
  - Requests for `L2`-tier official services require an approver whose `CMS_PERMEMP.EMPLEVEL` maps to `L2`.

![Holiday Calendar and Approver Levels](../Diagrams/sysadm/holiday.png)

---

### 1.5 Kiosk Device Fleet Management
1. `SYSADM` registers each Raspberry Pi 5 kiosk (`POST /api/kiosk/devices` / `CMSADDKIOSK`) with `DEVICECODE`, `DEVICENAME`, `CANTEENID`, `KIOSKTYPE` (`STAFF_COUNTER` or `EMP_SELF_SERVICE`), and static intranet `IPADDRESS`.
2. Incoming kiosk requests pass through `detectKiosk` / `requireKiosk` middleware (`kioskDevice.middleware.js`), verifying the client IP matches an active (`STATUSID = 10`) registered terminal (loopback spoofing blocked on remote kiosk routes).
3. Fleet health is monitored in real time (`Online`, `Stale`, `Offline`) from periodic agent heartbeat telemetry (`POST /api/kiosk/heartbeat`).

![Kiosk Device Fleet Management](../Diagrams/sysadm/kiosk_fleet.png)

---

## 2. Canteen Operations & Consumer Workflows

### 2.1 Canteen Manager, Assistant & Staff Access & Daily Operations
- Users assigned `CNTMGR`, `CNTAST`, or `CNTSTF` sign in via local login or SSO and select/switch their active canteen from their `CANTEENROLES` assignments (`X-Canteen-ID` / active canteen context).
- **Dashboard & Analytics:** Operational metrics and financial/booking charts (`/api/charts/*`) load scoped to the active canteen (`Bookings Monitor`, `Analytics`, `Monthly Payroll Report`, `Menu Planning`, `Wallet Management`, `Official Bookings`, and `Serving Terminal`).

![Manager Access and Daily Operations](../Diagrams/cntmgr/All_work.png)

---

### 2.2 Meal Setup, Menu Planning & Maker-Checker Approval
1. **Master Setup (`CNTMGR` / `CNTAST`):**
   - **Menu Catalog (`CMS_MENUITEM`):** Maintain dishes (`POST/PUT /api/menu-items`) with auto-generated `MENUCODE` (`ITM...`) and `ISOFFSER` flag.
   - **Multi-Tier Pricing (`CMS_ITEMPRICE`, `CMS_ITMPRICDT`):** Configure effective-dated SCD Type-2 price bands across all 5 customer types (`PRM`, `CNT`, `OCE`, `VIS`, `OFF`).
   - **Meal Services (`CMS_SERVICE`):** Define service windows (e.g., `BREAKFAST`, `LUNCH`, `SNACKS`, `DINNER`) and default timings.
2. **Day Slot Scheduling (`CMS_DAYSLOT`):**
   - Schedule dated meal slots (`POST /api/day-slots`) with `SERVICEDATE`, `STARTTIME`, `ENDTIME`, booking cutoff (`BOOKCUTOFFMINS`), cancellation cutoff (`CANCELCUTOFFMINS`), and capacity limits (`MAXCAPACITY`).
3. **Day-Menu Composition & Maker-Checker Approval (`CMS_DAYMENU`):**
   - **Assistant (`CNTAST`)** composes dishes for a slot (`PUT /api/day-menus/slots/:daySlotId`) or generates up to 7 days in bulk (`POST /api/day-menus/bulk`), then submits for review (`POST /api/day-menus/slots/:daySlotId/submit` → `21 PEN`).
   - **Manager (`CNTMGR`)** reviews pending menus (`GET /api/day-menus/pending`) and either **Approves** (`POST .../approve` → `22 APR`, publishing items for consumer booking) or **Rejects** with remarks (`POST .../reject` → `23 REJ`, returning to draft for assistant correction). Managers can also publish directly where supported.

![Menu Item Planning and Approval](../Diagrams/cntmgr/menuItem_planning.png)

---

### 2.3 Employee Pre-Booking, Counter Serving, Walk-In POS & No-Show Sweep
1. **Advance Meal Pre-Booking (`PRM`, `CNT`, `OCE`, `VIS`):**
   - Consumers view published menus (`GET /api/bookings/weekly-menu` for 7-day planning or `/api/day-menus/published`) across non-holiday dates prior to `BOOKCUTOFF`.
   - Submitting `POST /api/bookings` (or `POST /api/bookings/weekly-batch`) runs `CMSADDBOOK` inside an ACID transaction:
     - Checks holiday/cutoff rules (all evaluated in **IST / `Asia/Kolkata`**).
     - Acquires capacity locks on `CMS_DAYMENU` and enforces one active booking per `(CUSTOMERID, SERVICEID, SERVICEDATE)` via `CMS_PBACTIVE` primary key.
     - For `CNT` / `VIS`: verifies and debits `CMS_WALLET` balance atomically (`44 DBT` in `CMS_WALLETTRAN`).
     - For `PRM`: skips wallet debit and marks booking for monthly payroll recovery.
     - Creates booking in `30 CRT` (*Created*) and writes `CMS_BOOKHIST` / `CMS_BOOKITMHST`.
   - **Modify / Cancel Before Cutoff:** Consumers can modify items (`PUT /api/bookings/:id/items`, `POST/PATCH/DELETE /api/bookings/:id/items...`) or cancel (`POST /api/bookings/:id/cancel` → `33 CAN`), releasing `CMS_PBACTIVE`, restoring item capacity, and refunding wallet (`43 REL` / credit) for `CNT`/`VIS`.
2. **Serving Counter Operations (`CNTMGR`, `CNTAST`, `CNTSTF`):**
   - At `/kiosk/serving-terminal` (or counter terminal), staff scan an RFID card or look up `EMPCODE` / `LOGINID` / `BOOKNO` (`GET /api/bookings/resolve` or `POST /api/bookings/scan-rfid`).
   - Staff mark the full order served (`POST /api/bookings/:id/serve`) or serve individual line items (`POST /api/bookings/:id/items/:itemId/serve`). When all items are dispensed, status moves `30 CRT → 32 SRV` and clears `CMS_PBACTIVE`.
   - **Walk-In Surplus POS (`/api/walkin`):** If no advance booking exists and surplus food remains, counter staff dispense spot meals (`BOOKTYPE = WI`), deducting `CNT`/`VIS` wallets immediately or recording `PRM` payroll charges.
3. **End-of-Day No-Show Sweep (`CMSNOSHOWBOOK`):**
   - Uncollected `CRT` bookings after service close transition to `34 NOS` (*No Show*):
     - **Automatic Scheduler (`noShowSweep.job.js`):** Runs daily at `NOSHOW_SWEEP_TIME_IST` (default `00:15 IST`, sweeping up to yesterday IST so offline kiosks finish syncing late serves first), plus a startup catch-up check.
     - **Manual / API Trigger:** `POST /api/bookings/no-show-sweep` (`SYSADM` or `CNTMGR` — `CNTMGR` scoped to accessible canteens) or individual counter no-show (`POST /api/bookings/:id/no-show`).
     - **DB Cron Fallback:** `database_sybase/jobs/NOSHOW_ISQL_FALLBACK.sql` executes `CMSNOSHOWBOOK` directly via `isql`.

![Employee Booking and Serving](../Diagrams/cntmgr/emp_booking_serving.png)

---

### 2.4 Prepaid Wallet Top-Up & Cash Withdrawal Workflow
1. **Cash Top-Up (`CNTMGR` only — strictly no `SYSADM`):**
   - Manager looks up an eligible `CNT` or `VIS` customer (`GET /api/wallets/...`), records cash received (`POST /api/wallets/:customerId/topup`), and `CMS_WALLET.BALANCE` + immutable `CMS_WALLETTRAN` (`40 DEP`) update atomically.
2. **Withdrawal Request & Approval (`CMS_WALLETWD`):**
   - Contract employee or visitor requests a cash withdrawal (`POST /api/wallets/:customerId/withdraw-request`). Funds are locked into `RESERVEDAMT` (preventing double-spending; status `50 REQ`).
   - Customer can cancel while `REQ` (`POST .../cancel` → `53 CAN`, releasing `RESERVEDAMT`).
   - **Canteen Manager (`CNTMGR`)** reviews canteen-scoped requests and either **Approves** (`51 COM`: deducts `BALANCE` & `RESERVEDAMT`, records `41 WTH` ledger entry) or **Rejects** (`52 REJ`: releases `RESERVEDAMT` back to available balance).

![Wallet Top-Up and Withdrawal Review](../Diagrams/cntmgr/wallet.png)

---

### 2.5 Official Catering Request, Two-Tier Approval & Kitchen Fulfillment
1. **Service & Combo Catalog (`CNTMGR`):** Configures `CMS_OFFSERV` (including `CUTOFFHOURS` and `REQAPPRLVL`: `L1` or `L2`) and packaged `CMS_OFFCOMBO` menus (`COMBOPRICE = GROSSPRICE + HANDLINGCHARGE`).
2. **Request Submission (`PRM` only):** Permanent employee submits an event request (`POST /api/official-requests/bookings`) selecting venue, guest count, date/time, combos, and an eligible approver (`L1`/`L2` checked against `CMS_LVLMAP`) → status `35 SUB` (*Submitted*) or pending approver review.
3. **Grade-Based Approver Review:** Assigned approver (`GET /api/official-requests/approvals/assigned`) either **Approves** (`→ 36 PENMGR`, forwarding to Canteen Manager) or **Rejects** (`→ 38 REJ`, allowing requester to edit & resubmit via `PUT .../resubmit`).
4. **Manager Acceptance & Kitchen Prep (`CNTMGR` / `CNTAST` / `CNTSTF`):**
   - `CNTMGR` accepts (`→ 37 CNF` *Confirmed*) or rejects (`→ 38 REJ`).
   - Confirmed orders populate Kitchen Prep (`GET /api/official-requests/kitchen-prep/summary`), where kitchen staff track dish states (`PENDING → COOKING → READY` in `CMS_OFFPREP`) and update order fulfillment (`61 RDY → 62 DISP → 63 DELV`).

![Official Catering Request and Fulfillment](../Diagrams/cntmgr/official_request.png)

---

## 3. Core Interaction Sequence Diagrams

### 3.1 First-Time SSO Onboarding & Login Sequence
Illustrates AES-128-ECB token decryption, `CMSCHKEMP` lookup against `cowaa.CMS_VEMP`, existing-user JWT issuance, and single-transaction `CMSREGPERM` provisioning (`CMS_USER` + `CMS_CUSTOMER` + `CMS_PERMEMP`) when an unregistered employee chooses their default canteen.

![First-Time SSO Login Sequence](../Diagrams/sequence_diagram/SSO_Login.png)

### 3.2 Advance Meal Pre-Booking Sequence
Illustrates Zod/cutoff validation, `CMSADDBOOK` capacity row locking, `CMS_PBACTIVE` duplicate booking prevention, customer-type branching (`CNT`/`VIS` wallet debit vs. `PRM` payroll recovery), rollback on failure, and `CRT` audit commit.

![Advance Booking Sequence](../Diagrams/sequence_diagram/advance_booking.png)

### 3.3 Edge Kiosk Offline Operation & Synchronization Sequence
Illustrates Raspberry Pi kiosk bootstrap (`GET /api/kiosk/bootstrap`), disconnected local SQLite WAL operation (cached master data + FIFO `outbox_bookings` / `outbox_serving_events` with idempotent UUIDs), automatic 15-second outbox uplink sync on reconnect (`POST /api/kiosk/sync/offline` / `sync/serving-events`), and periodic heartbeat telemetry.

![Kiosk Offline and Sync Sequence](../Diagrams/developers/kiosk.png)

---

## 4. Lifecycle State Transition Diagrams

### 4.1 Day-Menu Approval Lifecycle (`CMS_DAYSLOT.APPRSTATUSID`)
`20 DRF` (Draft) → `21 PEN` (Pending Approval) → `22 APR` (Approved/Published) or `23 REJ` (Rejected → revised back to `DRF`).

![Day-Menu Approval State Diagram](../Diagrams/state_diagrams/daymenu_state_diagram.png)

### 4.2 Personal Meal Booking Lifecycle (`CMS_BOOKING.STATUSID`)
`30 CRT` (Created) → `32 SRV` (Served at counter), `33 CAN` (Cancelled pre-cutoff or counter override), or `34 NOS` (No-Show via end-of-day sweep).

![Personal Booking State Diagram](../Diagrams/state_diagrams/PB_state_diagram.png)

### 4.3 Official Catering Request Lifecycle (`CMS_OFFBOOK.STATUSID`)
`35 SUB` (Submitted) → `36 PENMGR` (Pending Manager) → `37 CNF` (Confirmed) → `61 RDY` (Ready) → `62 DISP` (Dispatched) → `63 DELV` (Delivered), or `38 REJ` (Rejected → editable/resubmitted to `SUB`).

![Official Service State Diagram](../Diagrams/state_diagrams/official_service_state_diagram.png)

### 4.4 Wallet Withdrawal Lifecycle (`CMS_WALLETWD.STATUSID`)
`50 REQ` (Requested, reserved in `RESERVEDAMT`) → `51 COM` (Approved & deducted), `52 REJ` (Rejected & released), or `53 CAN` (Cancelled & released).

![Wallet Withdrawal State Diagram](../Diagrams/state_diagrams/wallet_state_diagram.png)
