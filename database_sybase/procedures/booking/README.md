# Booking JSON input

`CMSADDBOOK`, `CMSUPDBOOKITEM`, and `CMSADDBOOKWEEKLY` accept `VARCHAR(8000)` JSON-string parameters matching the MySQL stored procedure signatures (`@PITEMSJSON` / `@PBOOKINGSJSON`) and parse them into session-local `#TMP` tables inside each procedure.

| Procedure | Parameter | Expected JSON Shape |
| --- | --- | --- |
| `CMSADDBOOK` | `@PITEMSJSON VARCHAR(8000)` | `[{"DAYMENUID": 10, "QTY": 1}, ...]` |
| `CMSUPDBOOKITEM` | `@PITEMSJSON VARCHAR(8000)` | `[{"DAYMENUID": 10, "QTY": 2}, ...]` |
| `CMSADDBOOKWEEKLY` | `@PBOOKINGSJSON VARCHAR(8000)` | `[{"SERVICEDATE": "2026-11-26", "SERVICEID": 1, "ITEMS": [{"DAYMENUID": 10, "QTY": 1}]}, ...]` |

`CMSNOSHOWBOOK` retains scalar parameters and is deployed from `write/BOOKING_SERVICE_PROCEDURES.sql` after the common, wallet, and other booking procedure files so its calls to `CMSGENAUTO` resolve.

## ASE locking

The procedures use ASE `HOLDLOCK` table options inside transactions. ASE holds the read locks until the transaction ends at isolation levels 1–3; at isolation level 0 it warns and ignores `HOLDLOCK`, and `HOLDLOCK` with `READ UNCOMMITTED` is an error. Keep calls out of isolation level 0 and have the caller retry transactions selected as deadlock victims. `UPDLOCK` is SQL Server syntax and is not used here.

`CMSUPDBOOKITEM` only replaces a booking whose existing item lines are all still confirmed. It snapshots the header and lines first, and rejects mixed served/cancelled line states so those lines cannot be deleted or reactivated by a replacement request.
