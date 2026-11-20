# CMS Performance & Load Testing Suite (k6)

Automated load, stress, and soak testing scenarios for the ISRO Canteen Management System (CMS) backend using [k6](https://k6.io/).

---

## 1. Prerequisites & Installation

Install `k6` on your client machine (laptop):

* **Windows (Winget)**:
  ```powershell
  winget install k6
  ```
* **Windows (Chocolatey)**:
  ```powershell
  choco install k6
  ```
* **Linux (Debian / Ubuntu / Raspberry Pi)**:
  ```bash
  sudo gpg -k
  sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
  echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
  sudo apt-get update && sudo apt-get install k6
  ```

---

## 2. Test Scenarios Overview

| File | Scenario | Target Concurrency | Duration | Core Business Logic & Stored Procedures Tested |
| :--- | :--- | :--- | :--- | :--- |
| **`scenarios/01_smoke.js`** | Smoke Test | 5 VUs | 30s | Basic HTTP routing, health endpoint, latency baseline. |
| **`scenarios/02_menu_browse.js`** | Menu Browsing | 25–50 VUs | 2m | `CMSVIEWMENU`, `CMSVIEWMENURANGE`, `CMSLISTBOOK`, JWT auth. |
| **`scenarios/03_booking_rush.js`** | Booking Rush | 20–80 VUs | 2.5m | `CMSADDBOOK`, `CMSCANCELBOOK`, `CMS_BOOKCTR` lock, `CMS_DAYMENU` capacity. |
| **`scenarios/04_soak_memory_leak.js`** | Soak / Endurance | 25 VUs | 30m–1h | Sustained query load to detect memory leaks, Node.js GC stalls, connection drops. |

---

## 3. Database & Stored Procedure Concurrency Insights

Our inspection of the database schema and stored procedures identified critical business logic and concurrency mechanisms that govern high-load behavior:

### A. Menu Reading Logic (`CMSVIEWMENU` & `CMSVIEWMENURANGE`)
* **Approval & Status Gate**: Menus must have `APPRSTATUSID = 'APR'` (approved by Canteen Manager `CNTMGR`) and status `'ACT'`.
* **Cutoff Enforcement**: Items past their `BOOKUNTIL` cutoff timestamp are automatically filtered out by `CMSVIEWMENU`.
* **Customer Pricing Subquery**: Calculates customer-specific tiered pricing (`PRM`, `CNT`, `OCE`, `VIS`) via a correlated subquery on `CMS_ITEMPRICE` & `CMS_ITMPRICDT`.
* **Schema Requirement**: `GET /api/day-menus/published` strictly requires both `canteenId` and `serviceDate=YYYY-MM-DD` query parameters.

### B. Booking Creation Logic (`CMSADDBOOK`)
* **Strict Duplicate Constraint**: A customer can have **only one active non-cancelled booking** per `(SERVICEID, SERVICEDATE)`. An attempt to book twice throws SQLSTATE 45000 (`An active booking already exists for this service and date`).
* **Table Locks & Row-Level Serializations**:
  1. `SELECT ... FROM CMS_DAYMENU WHERE DAYMENUID IN (...) FOR UPDATE;` — Row lock to ensure atomic capacity verification against `AVAILQTY`.
  2. `SELECT LASTNO FROM CMS_BOOKCTR WHERE BOOKTYPEID = ... AND SERVICEID = ... FOR UPDATE;` — Row lock to serialize booking sequence generation (`VBOOKSEQ = LASTNO + 1`). Under 50–80 concurrent bookers hitting the same meal service, this is the primary contention hotspot.
  3. `SELECT ... FROM CMS_WALLET WHERE CUSTOMERID = ... FOR UPDATE;` — For contractor employees (`CNT`) and visitors (`VIS`), debits balance and records `CMS_WALLETTRAN`. (Permanent employees `PRM` bypass wallet checks).
* **Booking Cleanup (`CMSCANCELBOOK`)**:
  In `scenarios/03_booking_rush.js`, after a booking is verified, it is cancelled via `PATCH /api/bookings/:id/cancel`. This removes the lock in `CMS_PBACTIVE`, allowing the virtual user to place another booking in subsequent loop iterations without triggering duplicate booking errors.

---

## 4. How to Run the Tests

### A. Against Localhost:
```powershell
cd load_test
k6 run scenarios/01_smoke.js
k6 run scenarios/02_menu_browse.js
k6 run scenarios/03_booking_rush.js
k6 run scenarios/04_soak_memory_leak.js
```

### B. Against Remote Server (Dev Environment):
Pass `-e TARGET_URL=...` pointing to the server's IP and port:
```powershell
cd load_test

# 1. Smoke test
k6 run -e TARGET_URL=http://192.168.1.100:8080 scenarios/01_smoke.js

# 2. Menu browsing load
k6 run -e TARGET_URL=http://192.168.1.100:8080 scenarios/02_menu_browse.js

# 3. Transactional booking rush
k6 run -e TARGET_URL=http://192.168.1.100:8080 scenarios/03_booking_rush.js

# 4. 30-Minute Soak Test (override duration with -e SOAK_DURATION=1h if desired)
k6 run -e TARGET_URL=http://192.168.1.100:8080 -e SOAK_DURATION=30m scenarios/04_soak_memory_leak.js
```

---

## 5. What to Monitor on the Server During Runs

1. **Node.js Heap & Event Loop**:
   ```bash
   pm2 monit
   # or with docker
   docker stats cms_backend
   ```
   *Watch for*: Heap memory steadily rising during the 30-minute soak test without dropping after GC.
2. **Rotating File Logs**:
   Inspect `cms/logs/cms-app.log`. Verify that every request has a matching `X-Correlation-ID` header and correlation ID in the log entry.
3. **MySQL Connection Pool & Lock Wait Times**:
   ```sql
   SHOW STATUS LIKE 'Threads_connected';
   SHOW STATUS LIKE 'Innodb_row_lock_waits';
   SHOW STATUS LIKE 'Innodb_row_lock_time_avg';
   ```
