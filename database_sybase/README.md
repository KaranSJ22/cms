# CMS Sybase ASE migration

This folder is the Sybase ASE target for the MySQL database in `cms/database`. The target database is `CMS_DB`; the source scripts use `cms_db`. Preserve the source's table and stored procedure identifiers when completing the conversion. Sybase objects are owned by `dbo`.

## Current status

The Sybase SQL is a partial conversion and is **not ready for production deployment**. The deployment entry points in `deploy/` are empty. A source-to-target inventory also found differences in table names and procedure coverage; see [`migrations/README.md`](migrations/README.md) for the checklist. Do not use the source MySQL reset scripts against Sybase.

Target engine declared by the scripts: SAP Sybase ASE 16.0 SP04 or later. Confirm database name case behavior, page size, character set, sort order, driver support, and server configuration with the DBA before creating the target database.

## Migration sequence

1. Reconcile object names and complete the schema conversion.
2. Complete stored procedure and job conversions, including behavior and error semantics.
3. Prepare a consistent source snapshot and load data in foreign-key dependency order. Preserve identity values and reseed identity counters after loading.
4. Deploy seed data, then configure the no-show job.
5. Compare data and exercise application-facing procedures before cutover.

The deployment scripts are intentionally not populated until the inventory gaps are closed, to avoid presenting an incomplete rollout as a usable deploy.

## Key conversion rules

- Map `AUTO_INCREMENT` to `IDENTITY`, `BOOLEAN`/`TINYINT(1)` to `TINYINT`, and review date/time and decimal precision explicitly.
- Replace MySQL timestamp-on-update behavior with explicit updates in procedures.
- Port MySQL JSON and `JSON_TABLE` logic to a Sybase-supported parsing design while retaining validation and result behavior.
- Review error propagation, rollback, `@@error` checks, identity retrieval, locking, and generated-number concurrency.
- Replace MySQL events with a managed Sybase job and document its schedule, owner, logging, and recovery procedure.

