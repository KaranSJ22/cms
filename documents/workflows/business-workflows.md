# Core Business Workflows (Developer Trace)

End-to-end technical trace mapping user actions through Frontend Pages -> Backend Routes -> Stored Procedures -> Database Tables & Status Transitions.

---

## 1. Authentication, SSO, RFID & Default Canteen

- **Local Login:**
  1. `LoginPage.jsx` -> `POST /api/auth/login` (rate-limited: 10 req / 15 min / IP).
  2. `auth.service.js` invokes `CMSLOGININFO(PIDENTIFIER)`, returning user/customer info (`RS-0`), `SYSTEMROLES` (`RS-1`), and `CANTEENROLES` (`RS-2`).
  3. Verifies `PWDHASH` with `bcrypt`, signs JWT (`USERID`, `LOGINID`, `CUSTOMERID`, `CTYPECODE`, `DEFAULTCANTEENID`, `SYSTEMROLES`, `CANTEENROLES`).
- **ISRO SSO / RFID Login:**
  - `SsoCallbackPage.jsx` -> `POST /api/auth/sso` validates external token against `SSO_SECRET_KEY`.
  - `POST /api/auth/rfid` validates hardware key via `CMSVALIDATEACCKEY` and resolves login claims via `CMSLOGININFO`.
- **Default Canteen Preference:**
  - `ISROHeader.jsx` -> `PUT /api/auth/default-canteen` -> `CMSUPDUSERDEFAULTCANTEEN(PUSERID, PCANTEENID)` updates `CMS_USER.DEFAULTCANTEENID`.

---

## 2. Menu Planning, Day Slots & Approval Workflow

1. **Master Menu & SCD Type-2 Pricing:**
   - `MenuCatalogPage.jsx` -> `/api/menu-items` (`CMSADDMENUITEM`, `CMSUPDMENUITEM` -> `CMS_MENUITEM`, `CMS_MENUHIST`).
   - `PricingPage.jsx` -> `POST /api/pricing/menu-items/:menuItemId` (`CMSADDITEMPRICE` -> `CMS_ITEMPRICE` + `CMS_ITMPRICDT` per `CTYPECODE`: `PRM`, `CNT`, `OCE`, `VIS`).
2. **Day Slot Scheduling:**
   - `DaySlotsPage.jsx` -> `POST /api/day-slots` (`CMSADDSLOT`) creates `CMS_DAYSLOT` (`STATUSID=10` `ACT`, `APPRSTATUSID=20` `DRF`).
3. **Drafting, Submission & Manager Approval:**
   - `DayMenuPlannerPage.jsx` (`SingleDayBuilder.jsx`) -> `PUT /api/day-menus/slots/:daySlotId` (`CMSREPLACEDMENUITEMS`) updates `CMS_DAYMENU` (`BOOKUNTIL`, `CANCELUNTIL`, `AVAILQTY`, `MAXQTY`, `ISPREBOOK`, `ISKIOSK`) and snapshots `CMS_DMENUHIST`.
   - `CNTAST` submits (`POST /api/day-menus/slots/:daySlotId/submit` -> `CMSSUBMITDMENU`), putting slot into pending approval (`GET /api/day-menus/pending`).
   - `CNTMGR` approves (`POST .../approve` -> `CMSAPPROVEDMENU`) or rejects (`POST .../reject` -> `CMSREJECTDMENU`).
   - `BulkMenuCreatorPage.jsx` -> `POST /api/day-menus/bulk` (`CMSBULKCREATEMENUFORWEEK`) creates slots & menus across up to 7 days (chunked by `chunkArrayByJsonBytes`).

---

## 3. Advance Pre-Booking, Modification & Cancellation

1. **Menu Discovery:**
   - `PreBookingPage.jsx` -> `GET /api/bookings/weekly-menu` calls `CMSVIEWMENURANGE`, `CMSLISTHOLIDAYSRANGE`, `CMSLISTBOOKINGSOFRANGE`, and `CMSGETDAYMENUBATCH` (resolving prices as of `SERVICEDATE` for the user's `CTYPECODE`).
2. **Create Booking (Single or 5-Day Batch):**
   - Single: `POST /api/bookings` -> `CMSADDBOOK(PBOOKTYPECODE='PB', ...)`.
   - Weekly batch: `POST /api/bookings/weekly-batch` -> `CMSADDBOOKWEEKLY(...)`.
   - Inside SP transaction:
     - Validates `BOOKUNTIL` cutoff and `AVAILQTY`.
     - Inserts `(CUSTOMERID, SERVICEID, SERVICEDATE, BOOKID)` into `CMS_PBACTIVE` (primary key enforces at most one active booking per customer/service/date).
     - Locks `CMS_BOOKCTR` to generate `BOOKNO`.
     - If `CTYPECODE` is wallet-eligible (`CNT` / `VIS`), locks `CMS_WALLET`, checks `BALANCE - RESERVEDAMT >= TOTALAMOUNT`, debits wallet, and inserts `CMS_WALLETTRAN`. `PRM` employees bypass wallet debit (settled via monthly payroll report).
     - Inserts `CMS_BOOKING` (`STATUSID=30` `CRT`) and `CMS_BOOKITEM`.
3. **Modify or Cancel Before Cutoff:**
   - Batch replace items: `PUT /api/bookings/:id/items` -> `CMSUPDBOOKITEM` (recomputes delta and adjusts wallet/inventory atomically).
   - Cancel: `PATCH /api/bookings/:id/cancel` -> `CMSCANCELBOOK` (validates `CANCELUNTIL` unless `PISSTAFFOVERRIDE=1`, transitions to `CAN`, writes `CMS_BOOKHIST`/`CMS_BOOKITMHST`, deletes `CMS_PBACTIVE` lock, and refunds wallet if applicable).

---

## 4. Counter Serving, Walk-In POS & Nightly No-Show Sweep

1. **Serving Terminal (`ServingTerminalPage.jsx`):**
   - Resolves terminal identity via `GET /api/kiosk/config` (`detectKiosk` -> `CMSIDENTIFYKIOSK`).
   - Operator logs in (`POST /api/kiosk/counter/login`), selects current slot (`GET /api/kiosk/counter/current-slot`), and scans RFID (`GET /api/kiosk/counter/resolve/:identifier` -> `CMSKIOSKRESOLVEBOOKING`).
   - Staff serves full order (`POST /api/kiosk/counter/serve` and `PATCH /api/bookings/:id/serve` -> `CMSSERVEBOOK`) or individual items (`PATCH /api/bookings/:id/items/:itemId/serve` -> `CMSSERVEBOOKITEM`). Status transitions `CRT (30)` -> `SRV (32)`, `CMS_PBACTIVE` row is deleted, and `CMS_BOOKHIST` is written.
2. **Surplus Walk-In POS (`OnSpotModal.jsx` / `/api/walkin`):**
   - Lookup employee (`CMSWALKINLOOKUPEMP`) or visitor (`CMSWALKINLOOKUPVISITOR`), or register visitor + wallet + RFID card (`POST /api/walkin/register-visitor` -> `CMSWALKINREGISTERVISITOR`).
   - Fetch active counter items (`GET /api/walkin/active-menu` -> `CMSWALKINGETACTIVEMENU`).
   - Submit order (`POST /api/walkin/serve` -> `CMSWALKINSERVE`), creating `CMS_BOOKING` (`BOOKTYPE='WI'`, immediately `SRV (32)`) and debiting `CMS_WALLET` where applicable.
3. **Nightly No-Show Sweep (`EVT_CMS_DAILY_NOSHOW`):**
   - Runs daily at `23:59:50` (`database/events/NOSHOW_EVENT.sql`) calling `CMSNOSHOWBOOK(CURDATE(), NULL, 1)` to transition uncollected `CRT (30)` bookings to `NOS (34)`, record `CMS_BOOKHIST`, and clear `CMS_PBACTIVE`.

---

## 5. Prepaid Wallet & Withdrawal Lifecycle (`CNT` / `VIS`)

1. **Manager Top-Up:** `WalletPage.jsx` -> `GET /api/wallets/customer-lookup/:identifier` -> `POST /api/wallets/topup` (`CMSADDWALLETAMT` updates `CMS_WALLET.BALANCE` and appends `CMS_WALLETTRAN` with `REFNO` via `CMSGENAUTO`).
2. **Customer Withdrawal Claim:** `EmployeeWalletPage.jsx` -> `POST /api/wallets/withdraw/request` (`CMSREQWALLETWD`) creates `CMS_WALLETWD` and reserves funds (`RESERVEDAMT`).
3. **Manager Review:** `CNTMGR` approves (`POST .../approve` -> `CMSAPPWALLETWD`, canteen-scoped via `WALLETWD`), rejects (`POST .../reject` -> `CMSREJWALLETWD`), or customer/staff cancels (`POST .../cancel` -> `CMSCANWALLETWD`).

---

## 6. Official Meeting Catering & Multi-Tier Approval

1. **Setup:** `CNTMGR` configures `CMS_OFFSERV` and `CMS_OFFCOMBO`/`CMS_OFFCOMBDT` (`OfficialServicesManagerPage.jsx` -> `/api/official-requests/services`, `/combos`). `SYSADM` maintains grade-to-tier mappings `CMS_LVLMAP` (`EMPLEVEL` `VARCHAR(4)` such as `SB01`, `SC`–`SG` -> `L1`/`L2`) on `LevelMappingPage.jsx`.
2. **Requisition:** Employee submits (`OfficialBookingPage.jsx` -> `POST /api/official-requests/bookings` -> `CMSOFFCREATEBOOKING`), selecting an eligible approver from `GET /api/official-requests/approvers`.
3. **Approver Sign-Off:** Designated approver acts on `AssignedApprovalsPage.jsx` (`POST /api/official-requests/approvals/:id/action` -> `CMSOFFPROCESSAPPROVER`), logging to `CMS_OFFAPPR`. Rejected requests can be resubmitted (`PUT /api/official-requests/bookings/:id/resubmit`).
4. **Manager Acceptance & Kitchen Prep:** `CNTMGR` accepts on `OfficialBookingsMonitorPage.jsx` (`POST /api/official-requests/manager/:id/action` -> `CMSOFFPROCESSMANAGER`). Confirmed events flow to `OfficialKitchenPrepPage.jsx`, where staff update dish prep status (`CMS_OFFPREP` via `CMSOFFUPDATEDISHPREP`) and event fulfillment (`CMSOFFUPDATEFULFILLMENT`).

---

## 7. Offline Kiosk Synchronization (`kiosk/agent/`)

1. **Downlink Bootstrap:** `kiosk/agent` periodically fetches `GET /api/kiosk/bootstrap-package` (`CMSKIOSKGETBOOTSTRAP`) to refresh local SQLite (`better-sqlite3` WAL) caches (`cached_customers`, `cached_wallets`, `cached_day_slots`, `cached_menu_items`, `cached_today_bookings`).
2. **Offline Operation:** Self-service bookings and counter serving events enqueue into `outbox_bookings` / `outbox_serving_events` with idempotency UUIDs.
3. **Uplink Sync:** When connectivity resumes, `sync.worker.js` posts batches to `POST /api/kiosk/sync-offline` and `POST /api/kiosk/sync-serving`. The central backend processes each item independently so one failure (e.g., `REJECTED_INSUFFICIENT_FUNDS`) does not roll back valid items in the batch.
4. **Telemetry:** Agent posts periodic health payloads to `POST /api/kiosk/heartbeat` (`CMSHEARTBEATKIOSK`), viewable on `KioskDevicesPage.jsx` (`/api/kiosk/devices/telemetry`).
