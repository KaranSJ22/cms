# Database Architecture — CMS (Canteen Management System)

> **Source of Truth**: This document is derived directly from `database/schema/`, `database/procedures/`, `database/events/`, `database/migrations/`, and `database/execution_order.txt`.
> **Schema Rules**: Tables start with `CMS_` followed by an uppercase suffix of 10 characters or fewer (except legacy/longer suffixes like `CMS_CANTEENROLE` and `CMS_OFFBOOKCTR`). Columns are uppercase alphanumeric (no underscores).
> **Sybase Migration Note**: `database_sybase/` contains a partial SAP Sybase ASE 16 port (not yet production-ready; see `database_sybase/README.md`). Active runtime and Docker deployments use MySQL 8.0.

---

## 1. Database Engine

| Property       | Value            |
|---------------|------------------|
| RDBMS         | MySQL 8.0+ (InnoDB)|
| Database Name | `cms_db` (SQL scripts) / `CMS_DB` (Docker default) |
| Character Set | utf8mb4          |
| Collation     | utf8mb4_unicode_ci |

---

## 2. Schema Organisation

The schema is organized into **20 SQL files** in `database/schema/` defining **47 tables**, executed in dependency order (see `database/execution_order.txt` and `database/RUN_ALL.sql`; note that step 16 `SCRNROLE_SCHEMA.sql` in `execution_order.txt` is omitted in the active schema directory):

| # | File | Module/Domain | Tables Defined |
|---|------|---------------|----------------|
| 1 | `USER_SCHEMA.sql` | Login accounts & default canteen | `CMS_USER` |
| 2 | `COMMON_SCHEMA.sql` | Status lookup & auto-number sequences | `CMS_STATUS`, `CMS_AUTONOS` |
| 3 | `CUSTOMER_SCHEMA.sql` | Customer types & base identity | `CMS_CUSTTYPE`, `CMS_CUSTOMER` |
| 4 | `ACCESSKEY_SCHEMA.sql` | RFID / QR / Kiosk access keys | `CMS_ACCKEY` |
| 5 | `SERVICE_SCHEMA.sql` | Service catalog & audit | `CMS_SERVICE`, `CMS_SERVHIST` |
| 6 | `CENTER_SCHEMA.sql` | Centre facilities | `CMS_CENTER` |
| 7 | `CANTEEN_SCHEMA.sql` | Canteen master | `CMS_CANTEEN` |
| 8 | `KIOSK_SCHEMA.sql` | Physical hardware kiosks | `CMS_KIOSK` |
| 9 | `DAYSLOT_SCHEMA.sql` | Daily operational meal slots & audit | `CMS_DAYSLOT`, `CMS_SLOTHIST` |
| 10 | `MENUITEM_PRICE_SCHEMA.sql` | Menu items, audit, & Type-2 pricing | `CMS_MENUITEM`, `CMS_MENUHIST`, `CMS_ITEMPRICE`, `CMS_ITMPRICDT` |
| 11 | `DAYMENU_SCHEMA.sql` | Day-wise published menus & audit | `CMS_DAYMENU`, `CMS_DMENUHIST` |
| 12 | `BOOKING_SCHEMA.sql` | Pre-booking, kiosk, walk-in orders | `CMS_BOOKTYPE`, `CMS_BOOKCTR`, `CMS_BOOKING`, `CMS_BOOKITEM`, `CMS_PBACTIVE`, `CMS_BOOKHIST`, `CMS_BOOKITMHST` |
| 13 | `ROLE_SCHEMA.sql` | Role master | `CMS_ROLE` |
| 14 | `CANTEENROLE_SCHEMA.sql` | Canteen-scoped role assignments | `CMS_CANTEENROLE` |
| 15 | `USERROLE_SCHEMA.sql` | System-wide user role assignments | `CMS_USERROLE` |
| 16 | `EMPLOYEES_VISITOR_SCHEMA.sql` | Profiles (Perm, OCE, Visitor) | `CMS_PERMEMP`, `CMS_OCEEMP`, `CMS_VISITOR` |
| 17 | `HOLIDAY_SCHEMA.sql` | Facility holiday calendar | `CMS_HOLIDAY` |
| 18 | `MENUTEMPLATE_SCHEMA.sql` | Recurring menu templates | `CMS_MENUTPL`, `CMS_MENUTPLDT` |
| 19 | `WALLET_SCHEMA.sql` | Customer wallet & transaction ledger | `CMS_WALLET`, `CMS_WALLETTRAN`, `CMS_WALLETWD` |
| 20 | `OFFICIAL_REQUEST.sql` | Official meeting catering, approvals & prep | `CMS_LVLMAP`, `CMS_OFFSERV`, `CMS_OFFCOMBO`, `CMS_OFFCOMBDT`, `CMS_OFFBOOKCTR`, `CMS_OFFBOOK`, `CMS_OFFAPPR`, `CMS_OFFPREP` |

---

## 3. Complete Table Inventory (47 Tables)

### Common & Master Config
- **`CMS_STATUS`**: System-wide status lookup table (partitioned by `STATUSGRP`).
- **`CMS_AUTONOS`**: Auto-number sequencing table with audit metadata.
- **`CMS_CUSTTYPE`**: Customer types (`PRM`, `CNT`, `OCE`, `VIS`, `OFF`).
- **`CMS_HOLIDAY`**: System-wide facility holidays.

### Identity & Facilities
- **`CMS_CENTER`**: Centre facility master.
- **`CMS_CANTEEN`**: Canteen master scoped under a Centre.
- **`CMS_USER`**: Authentication login identity (local/SSO) and `DEFAULTCANTEENID` preference.
- **`CMS_ROLE`**: System roles (`SYSADM`, `CNTMGR`, `CNTAST`, `CNTSTF`, etc.).
- **`CMS_USERROLE`**: System-wide user role assignments.
- **`CMS_CANTEENROLE`**: Canteen-scoped operational role assignments.
- **`CMS_CUSTOMER`**: Canteen customer identity linked to `CMS_USER`.
- **`CMS_PERMEMP`**: Permanent employee profile (`EMPLEVEL` `VARCHAR(4)` e.g. `SB01`/`SC`–`SG`, `DEPT`, `DESIG`).
- Contractor identity is stored in `CMS_USER.LOGINID`; default canteen and contract validity are stored in `CMS_CUSTOMER.DEFCANTEENID`, `VALIDFROM`, and `VALIDUNTIL`.
- **`CMS_OCEEMP`**: Other centre employee profile.
- **`CMS_VISITOR`**: Visitor profile (`MOBILENO`, `VISORG`, `VISPURPOSE`).
- **`CMS_ACCKEY`**: Hardware credentials (RFID UID, QR tokens, `EMPCARD`, `VISPASS`, `TEMPTOKEN`).
- **`CMS_KIOSK`**: Physical kiosk terminal registry (`STAFF_COUNTER` vs `EMP_SELF_SERVICE`).

### Menu, Pricing & Templates
- **`CMS_SERVICE`**, **`CMS_SERVHIST`**: Canteen meal service catalogue and audit log.
- **`CMS_MENUITEM`**, **`CMS_MENUHIST`**: Menu item master (`DESCR`, `ISOFFSER`) and audit log.
- **`CMS_ITEMPRICE`**, **`CMS_ITMPRICDT`**: Type-2 SCD effective-date price bands and per-customer-type rates.
- **`CMS_DAYSLOT`**, **`CMS_SLOTHIST`**: Daily meal window instances (`SERVICEDATE`, `STARTTIME`, `ENDTIME`) and audit.
- **`CMS_DAYMENU`**, **`CMS_DMENUHIST`**: Published menu items for a day-slot and audit log.
- **`CMS_MENUTPL`**, **`CMS_MENUTPLDT`**: Recurring menu template headers and component dishes.

### Bookings & Concurrency
- **`CMS_BOOKTYPE`**: Booking channels (`PB` = Pre-Booking, `KS` = Kiosk, `WI` = Walk-in).
- **`CMS_BOOKCTR`**: High-performance booking number sequence generator.
- **`CMS_BOOKING`**, **`CMS_BOOKHIST`**: Header and transition audit log (`BOOKEDAT`, `SERVEDAT`, `CANCELLEDAT`, `NOSHOWAT`).
- **`CMS_BOOKITEM`**, **`CMS_BOOKITMHST`**: Line items and line audit log.
- **`CMS_PBACTIVE`**: Concurrency guard (`PRIMARY KEY (CUSTOMERID, SERVICEID, SERVICEDATE)`, `UNIQUE (BOOKID)`) enforcing one active booking per customer/service/date.

### Wallet Ledger
- **`CMS_WALLET`**: Account balance header for contract workers and visitors.
- **`CMS_WALLETTRAN`**: Double-entry ledger (`BOOKID`, `AMOUNT`, `BALAFTER`, `STATUSID`).
- **`CMS_WALLETWD`**: User withdrawal request lifecycle.

### Official Meeting Catering & Workflow
- **`CMS_OFFSERV`**: Specialized official service catalog (Meeting Tea, High Tea, VIP Lunch).
- **`CMS_OFFCOMBO`**: Packaged meal combo definition (`COMBOPRICE = GROSSPRICE + HANDLINGCHARGE`).
- **`CMS_OFFCOMBDT`**: Dishes bundled inside an official combo.
- **`CMS_OFFBOOK`**, **`CMS_OFFBOOKCTR`**: Official booking requests and sequence counter.
- **`CMS_OFFAPPR`**: Multi-tiered approval log (`ACTIONCODE`, `REMARKS`, `ACTIONAT`).
- **`CMS_LVLMAP`**: Employee level to approval tier mapping (`EMPLEVEL` `VARCHAR(4)` -> `APPRLVL` `L1`/`L2`).
- **`CMS_OFFPREP`**: Kitchen preparation status tracker (`PENDING`, `COOKING`, `READY`) keyed by `(CANTEENID, PREPDATE, MENUITEMID)`.

---

## 4. Key Design Patterns & Normalized Rules

### 4.1 Schema Normalization Compliance
- **Table Naming**: Tables begin with `CMS_` followed by uppercase identifiers (most 10 chars or fewer without underscores, e.g., `CMS_USERROLE`, `CMS_ITMPRICDT`, `CMS_KIOSK`, `CMS_OFFCOMBDT`, `CMS_BOOKITMHST`; exceptions include `CMS_CANTEENROLE`, `CMS_OFFBOOKCTR`).
- **No Keyword Collisions**: Columns avoid reserved MySQL keywords (e.g. `EMPLEVEL` instead of `LEVEL`, `ACTIONCODE` instead of `ACTION`).
- **Uniform Timestamps & Audit**:
  - Timestamp columns consistently use the `...AT` suffix (`CREATEDAT`, `UPDATEDAT`, `BOOKEDAT`, `SERVEDAT`, `CANCELLEDAT`, `NOSHOWAT`).
  - Standard audit columns (`CREATEDBY`, `CREATEDAT`, `UPDATEDBY`, `UPDATEDAT`) are present across core tables (some tables omit `UPDATEDBY`).
- **Consistent Field Naming**:
  - `SERVICEDATE` is used uniformly across `CMS_DAYSLOT`, `CMS_BOOKING`, and `CMS_PBACTIVE`.
  - `BOOKID` is used consistently as the foreign key in `CMS_BOOKITEM`, `CMS_BOOKHIST`, `CMS_WALLETTRAN`, and `CMS_PBACTIVE`.
  - `MOBILENO` is used across both `CMS_USER` and `CMS_VISITOR`.
  - `DESCR` is standard for descriptions across `CMS_MENUITEM`, `CMS_ROLE`, `CMS_OFFCOMBO`, and `CMS_STATUS`.

### 4.2 Dual-Aliased Stored Procedures & API Layer
Stored procedures in `database/procedures/` and backend query mappers provide dual aliasing on several output result sets for compatibility:
- Timestamps: Returns both `BOOKEDAT` and `BOOKEDON`, `SERVEDAT` and `SERVEDON`, `CANCELLEDAT` and `CANCELLEDON`.
- Primary keys: Returns both `ITMPRICDTID` and `ITEMPRICEDTID`, `OFFCOMBDTID` and `COMBOITEMID`.
- Columns: Returns both `DESCR` and `ITEMDESCR`, `ISOFFSER` and `OFFSER`, `SERVICEDATE` and `SERVDATE`.

---

## 5. Stored Procedure, Event, Migration & Seed Organization

Stored procedures (**256 procedures across 30 `.sql` files** in `database/procedures/`) are modularized by domain (see [stored-procedures.md](database/stored-procedures.md) for the full parameter inventory):
- `booking/`: Pre-booking, weekly batch, kiosk/counter serve, cancellations, walk-in POS, no-show sweeps (`read/`, `write/`).
- `canteen/`: Centre, canteen, meal service, holiday, and resource-canteen resolution (`read/`, `write/`).
- `charts/`: 12 read-only analytics procedures across 4 files (`BOOKING_CHARTS_READ.sql`, `FINANCE_CUSTOMER_CHARTS_READ.sql`, `MENU_SERVICE_CHARTS_READ.sql`, `OPERATIONS_CHARTS_READ.sql`).
- `common/`: Health ping (`CMSPING`), status, customer types, auto-numbers (`CMSGENAUTO`), legacy screen/role-screen helpers (`read/`, `write/`).
- `daymenu/`: Day menu workspace, publishing, approval/rejection, bulk week creation, walk-in menu (`read/`, `write/`).
- `dayslot/`: Day slot scheduling and listing (`read/`, `write/`).
- `identity/`: User authentication (`CMSLOGININFO`), profiles, roles (`CMSASSIGNUSERROLE`, `CMSASSIGNCANROL`), access keys, default canteen (`read/`, `write/`).
- `kiosk/`: Kiosk device registration, heartbeat, self-service scan, counter resolution, offline bootstrap (`read/`, `write/`).
- `menuitem/`: Menu item catalog and SCD Type-2 effective pricing (`read/`, `write/`).
- `menutemplate/`: Recurring weekly menu templates (`read/`, `write/`).
- `officialrequest/`: Official catering, combos, grade-level mappings, multi-tier approvals, kitchen prep (`read/`, `write/`).
- `reporting/`: Serving manifests, kitchen summaries, monthly payroll reports, bulk bookings (`read/`, `write/`).
- `wallet/`: Ledger top-ups, debits, holds, refunds, and withdrawals (`read/`, `write/`).

Additional database directories:
- `database/events/`: `NOSHOW_EVENT.sql` (`EVT_CMS_DAILY_NOSHOW` at `23:59:50` daily).
- `database/migrations/`: Incremental schema/data migrations (e.g., `2026_12_10_observations.sql`).
- `database/seed/`: 6 seed scripts (`SEED_STATUS.sql`, `SEED_AUTONO.sql`, `SEED_DATA.sql`, `SEED_HOLIDAYS.sql`, `SEED_SERVICE.sql`, `SEED_MENUITEM.sql`).
