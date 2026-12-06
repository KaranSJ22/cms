# Sybase ASE 16 ODBC Parameter Metadata Investigation (`Error getting information about parameters`)

Controlled reproduction and root-cause analysis of `[odbc] Error getting information about parameters` on `node-odbc@2.6.0` + SAP Sybase ASE ODBC Driver (Windows), plus sizing audit of all 11 `VARCHAR(8000)` call sites.

---

## 1. Controlled `tempdb` Parameter Width Reproduction

**Initial finding on `{CALL tempdb..proc(?)}` cross-database syntax:** Calling cross-database `{CALL tempdb..tmp_p*(?)}` or `{CALL tempdb.dbo.tmp_p255(?)}` from a `CMS_DB` connection crashed the Node process with an access violation (`exit=3221225477`, i.e., `0xC0000005`), even for `VARCHAR(255)`. Switching the session/DSN to `tempdb` (`Database=tempdb` or `USE tempdb`) and calling `{CALL dbo.<proc>(?)}` succeeded for `VARCHAR(255)` (`[{"L":5}]`) and reproduced `"Error getting information about parameters"` cleanly:

| parameter type | value length | result | full `odbcErrors` (state, native code, message) |
| :--- | :--- | :--- | :--- |
| `VARCHAR(255)` | `5` (`"hello"`) | **OK:** `[{"L":5}]` | `[]` |
| `VARCHAR(1000)` | `5` (`"hello"`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(1900)` | `5` (`"hello"`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(2000)` | `5` (`"hello"`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(4000)` | `5` (`"hello"`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(8000)` | `5` (`"hello"`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(8000)` | `5000` (`"x".repeat(5000)`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(8000)` | `NULL` (`null`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `VARCHAR(8000) + INT` | `5 + INT` (`["hello", 42]`) | **FAIL:** `[odbc] Error getting information about parameters` | `[]` |
| `TEXT` | `5` (`"hello"`) | **FAIL:** `[odbc] Error executing the sql statement` | `[{"state":"ZZZZZ","code":201,"message":"[SAP][ASE ODBC Driver][Adaptive Server Enterprise]Procedure tmp_ptext expects parameter @P, which was not supplied.\n"}]` |

*(Raw `{CALL tempdb..proc(?)}` via both `conn.query` and `callSP` hit `CRASH exit=3221225477` across all 8 procs; same-DB `{CALL dbo.tmp_p255(?)}` returned `[{"L":5}]`. All throwaway `tempdb` procs were dropped afterwards.)*

---

## 2. `connection.callProcedure` on Smallest Failing Case (`tmp_p1000`)

Verbatim output on `tempdb` (`Database=tempdb`) with `tmp_p1000` (`@P VARCHAR(1000)`):

```text
CALLPROC_DSN | tmp_p1000 | ERR:{"message":"[odbc] CallProcedureAsyncWorker::Execute: Stored procedure 'tmp_p1000' doesn't exist","odbcErrors":[]}
CALLPROC_DBO_DSN | tmp_p1000 | ERR:{"message":"[odbc] The number of parameters the procedure expects and and the number of passed parameters is not equal","odbcErrors":[]}
```

Why `callProcedure("tempdb", "dbo", "tmp_p1000", ["hello"])` fails: `EXEC sp_sproc_columns 'tmp_probe'` returns **2 rows** for a 1-parameter proc (`RETURN_VALUE` with `column_type: 5` and `@P` with `column_type: 0`, `data_type: 12`, `length: 1000`), and `node-odbc` asserts `data->parameterCount == data->storedRows.size()` at [odbc_connection.cpp](file:///e:/CMS/Code/cms/backend/node_modules/odbc/src/odbc_connection.cpp#L1492) (`1 != 2`). Calling with `(null, null, "tmp_p1000", ...)` fails earlier at line 1436 (`SQLProcedures` returns 0 rows when catalog/schema are `NULL`).

---

## 3. `VARCHAR(8000)` Payload Size Measurement Across All 11 Call Sites

| Proc | Validation & Repo (`file:line`) | Realistic Payload Length | Worst-Case Payload Length (per Validation / Repo Bounds) |
| :--- | :--- | :--- | :--- |
| `CMSWALKINSERVE` | [walkin.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/walkin/walkin.validation.js#L48-L59), [walkin.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/walkin/walkin.repository.js#L63-L70) | ~28–215 bytes (1–8 counter items of `{"dayMenuId":123,"qty":1}` ≈ 26 B/item; >9 items > 255 B) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`, no item count cap) |
| `CMSADDBOOK` | [booking.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.validation.js#L26-L37), [booking.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.repository.js#L64-L73) | ~28–160 bytes (1–6 items of `{"DAYMENUID":123,"QTY":1}` ≈ 26 B/item; >9 items > 255 B) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`, no item count cap) |
| `CMSADDBOOKWEEKLY` | [booking.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.validation.js#L183-L202), [booking.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.repository.js#L84-L91) | **~430–750+ bytes** (5 days × 1–3 items/day; ~85+ B/day — already > 255 B) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`, no day/item count cap) |
| `CMSUPDBOOKITEM` | [booking.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.validation.js#L68-L88), [booking.service.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.service.js#L360-L368), [booking.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.repository.js#L100-L105) | ~28–160 bytes (1–6 mapped `{DAYMENUID, QTY}` items) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`, no item count cap) |
| `CMSADDITEMPRICE` | [pricing.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/pricing/pricing.validation.js#L16-L31), [pricing.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/pricing/pricing.repository.js#L10-L16) | **~32–190 bytes** (1–6 unique `CTYPECODE` enum entries × ~30 B) | **~220–240 bytes** realistically; capped at 6 unique `CTYPECODE`s (`enum` + uniqueness refine; `8,000` byte cap only in helper) |
| `CMSREPLACEDMENUITEMS` | [daymenu.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/daymenu/daymenu.validation.js#L34-L51), [daymenu.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/daymenu/daymenu.repository.js#L23-L25) | **~1,100–3,300+ bytes** (5–15 items × 10 fields ≈ 220 B/item without `REMARKS`, up to ~480 B/item with `REMARKS.max(255)`) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`) |
| `CMSBULKCREATEMENUFORWEEK` | [daymenu.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/daymenu/daymenu.validation.js#L91-L121), [daymenu.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/daymenu/daymenu.repository.js#L87-L107), [jsonParam.js](file:///e:/CMS/Code/cms/backend/src/utils/jsonParam.js#L41-L57) | **~5,200–14,500+ bytes** across chunks (5–7 `DAYS` × 5–10 items × ~205 B/item; >2 items already > 255 B) | **7,500 bytes per SP call** (`chunkArrayByJsonBytes(..., 7500)`; `DAYS.max(7)`, no `ITEMS` cap, rejects if 1 day > 7,500 B) |
| `CMSGETDAYMENUBATCH` | [booking.service.js](file:///e:/CMS/Code/cms/backend/src/modules/booking/booking.service.js#L297-L298), [daymenu.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/daymenu/daymenu.repository.js#L63-L73) | ~5–40 bytes (1–8 `DAYMENUID`s `[101,102,...]`) | **7,500 bytes per SP call** (`chunkArrayByJsonBytes(ids, 7500)`) |
| `CMSOFFCREATECOMBO` | [official.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/officialrequest/official.validation.js#L50-L61), [official.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/officialrequest/official.repository.js#L91-L103) | ~77–310 bytes (3–12 items of `{"MENUITEMID":12,"QTY":2}` ≈ 25 B/item) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`) |
| `CMSOFFUPDATECOMBO` | [official.validation.js](file:///e:/CMS/Code/cms/backend/src/modules/officialrequest/official.validation.js#L76-L85), [official.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/officialrequest/official.repository.js#L111-L125) | `null` or ~77–310 bytes (3–12 items) | **8,000 bytes** (`withJsonByteLimit(..., 8000)` & `serializeJsonParam(..., 8000)`) |
| `CMSREPORTGETBOOKINGITEMS` | [report.service.js](file:///e:/CMS/Code/cms/backend/src/modules/reports/report.service.js#L44-L46), [report.repository.js](file:///e:/CMS/Code/cms/backend/src/modules/reports/report.repository.js#L65-L78) | ~50–360 bytes (10–60 `BOOKID`s/month; >~40–50 IDs exceeds 255 B) | **7,500 bytes per SP call** (`chunkArrayByJsonBytes(ids, 7500)`) |

---

## 4. Root Cause & Fix Options (Not Implemented — Awaiting Approval)

### Root Cause
`node-odbc`'s `conn.query(sql, params)` calls `SQLPrepare` followed unconditionally by `ODBC::DescribeParameters` -> `SQLDescribeParam` ([odbc_connection.cpp](file:///e:/CMS/Code/cms/backend/node_modules/odbc/src/odbc_connection.cpp#L820-L827), [odbc.cpp](file:///e:/CMS/Code/cms/backend/node_modules/odbc/src/odbc.cpp#L1006-L1014)) **before** binding values or executing. For `{CALL dbo.proc(?)}`:
- Declared `VARCHAR(255)` succeeds in `SQLDescribeParam`.
- Declared `VARCHAR(1000)` through `VARCHAR(8000)` **always fails inside `SQLDescribeParam`** (returning non-success with empty `odbcErrors: []`), regardless of runtime string length (`5` vs `5000`), `NULL`, or additional parameters.
- Declared `TEXT` bypasses that error but fails at `SQLExecute` with ASE error `201` (`"Procedure tmp_ptext expects parameter @P, which was not supplied."`).
- Additionally, cross-database `{CALL tempdb..proc(?)}` / `{CALL tempdb.dbo.proc(?)}` from `CMS_DB` causes an access violation (`0xC0000005`) in the driver.

### Fix Options (Least Invasive First)

1. **(a) Smaller parameter size (`<= 255`):**
   - Only works for `CMSADDITEMPRICE` (capped at 6 unique `CTYPECODE`s, ~220–240 B max). Does **not** fit `CMSADDBOOKWEEKLY` (~430–750+ B), `CMSREPLACEDMENUITEMS` (~1,100–3,300+ B), or `CMSBULKCREATEMENUFORWEEK` (up to 7,500 B/call), and restricts multi-item orders unless redesigned into single-item calls or staging tables.
2. **(b) `connection.callProcedure(...)`:**
   - **Blocked as-is** on SAP ASE 16 without changing `node-odbc` C++, because ASE's `SQLProcedureColumns` returns `RETURN_VALUE` (`column_type: 5`) alongside parameters and marks input parameters as `column_type: 0` (`SQL_PARAM_TYPE_UNKNOWN`), causing `node-odbc` (`odbc_connection.cpp:1492,1543`) to reject every call with parameter-count mismatch.
3. **(c) Call-side workaround (pure JS in `backend/`, zero DB/C++ changes):**
   - In [odbc_connection.cpp](file:///e:/CMS/Code/cms/backend/node_modules/odbc/src/odbc_connection.cpp#L846-L850), when `conn.query(sql)` is called **without** `?` parameter markers (`params.length === 0`), `node-odbc` uses `SQLExecDirect` and completely skips `SQLPrepare`, `SQLNumParams`, and `SQLDescribeParam`.
   - In `callSP` ([connection.js](file:///e:/CMS/Code/cms/backend/src/db/connection.js)), either proactively or as a fallback on `"Error getting information about parameters"`, execute parameterless `EXEC dbo.<proc> <typed_literals>` (strictly validating types and escaping single quotes `'` -> `''` with control/NUL checks) so `SQLExecDirect` runs directly without `SQLDescribeParam`. Needs a quick `tempdb` verification that `SQLExecDirect("EXEC dbo.tmp_p8000 '5000 chars...'")` passes cleanly through ASE ODBC.
4. **(d) C++ fallback in `patches/odbc+2.6.0.patch` (last resort):**
   - Inside `ODBC::DescribeParameters` ([odbc.cpp](file:///e:/CMS/Code/cms/backend/node_modules/odbc/src/odbc.cpp#L991-L1018)) or `QueryAsyncWorker::Execute` ([odbc_connection.cpp](file:///e:/CMS/Code/cms/backend/node_modules/odbc/src/odbc_connection.cpp#L820-L827)), when `SQLDescribeParam` fails (`!SQL_SUCCEEDED(return_code)`), populate `ParameterType`, `ColumnSize`, `DecimalDigits`, and `Nullable` directly from `parameter->ValueType` / `parameter->BufferLength` (already captured by `ODBC::StoreBindValues` at lines 912–984: `SQL_C_CHAR` -> `SQL_VARCHAR`/`SQL_LONGVARCHAR` + `BufferLength - 1`, `SQL_C_DEFAULT` -> `SQL_NULLABLE`/`SQL_VARCHAR(1)`, `SQL_C_SBIGINT` -> `SQL_BIGINT`, `SQL_C_DOUBLE` -> `SQL_DOUBLE`, `SQL_C_BIT` -> `SQL_BIT`, `SQL_C_BINARY` -> `SQL_VARBINARY`), adding ~25–40 C++ lines to the patch (requiring `patch-package` to remain even after removing `multipleResultSets`).
