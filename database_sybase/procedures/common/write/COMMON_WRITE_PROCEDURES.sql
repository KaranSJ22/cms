/* ============================================================
   FILE    : COMMON_WRITE_PROCEDURES.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   DOMAIN  : Common / System Configuration (Write) +
             CMSGENAUTO (Auto-Number Generator)
   PROCEDURES:
     CMSGENAUTO       — Atomic daily-reset auto-number generator
     CMSGENAUTOREF    — Wrapper for wallet TXN reference numbers
     CMSADDSTATUS     — Insert new status entry
     CMSUPDSTATUS     — Update status name/group/descr
     CMSACTSTATUS     — Activate a status
     CMSDEACTSTATUS   — Deactivate a status
     CMSADDCUSTTYPE   — Insert customer type
     CMSUPDCUSTTYPE   — Update customer type
     CMSACTCUSTTYPE   — Activate customer type
     CMSDEACTCUSTTYPE — Deactivate customer type
     CMSADDSCREEN     — Insert UI screen
     CMSUPDSCREEN     — Update UI screen
     CMSACTSCREEN     — Activate screen
     CMSDEACTSCREEN   — Deactivate screen
     CMSSETROLESCN    — Upsert role-screen permission
     CMSREMOVEROLESCN — Soft-remove role-screen permission
     CMSADDAUTONO     — Insert auto-number config row
     CMSUPDAUTONO     — Update auto-number config row
   DIALECT CHANGES vs MySQL:
     - DECLARE EXIT HANDLER → explicit @@error checks post-DML.
     - SIGNAL SQLSTATE → RAISERROR + RETURN 1.
     - LAST_INSERT_ID() → @@IDENTITY captured immediately.
     - START TRANSACTION / COMMIT → BEGIN/COMMIT TRANSACTION.
     - SELECT COUNT(*) INTO var → SELECT @VAR = COUNT(*) FROM.
     - ON DUPLICATE KEY UPDATE → IF EXISTS...UPDATE ELSE INSERT.
     - TRIM() preserved (supported in Sybase ASE).
     - CURRENT_TIMESTAMP → GETDATE().
     - SET NOCOUNT ON mandatory in every procedure.
   ============================================================ */

USE CMS_DB
GO

-- ============================================================
-- CMSGENAUTO
-- Atomic daily-reset sequential number generator.
-- Called from within the CALLER's transaction (Pattern A/B).
-- Uses HOLDLOCK UPDLOCK on CMS_AUTONOS row for concurrency.
-- ============================================================

-- ============================================================
-- CMSGENAUTOREF
-- Convenience wrapper for generating wallet TXN reference numbers.
-- ============================================================

/* ============================================================
   CMS_STATUS — Status Mutation Procedures
   ============================================================ */





/* ============================================================
   CMS_CUSTTYPE — Customer Type Mutation Procedures
   ============================================================ */





/* ============================================================
   CMS_SCREEN — Screen Mutation Procedures
   ============================================================ */





/* ============================================================
   CMS_ROLESCREEN — Role-Screen Permission Mutations
   (MySQL source: CMS_ROLESCN — corrected to CMS_ROLESCREEN)
   ON DUPLICATE KEY UPDATE → IF EXISTS...UPDATE ELSE INSERT
   ============================================================ */



/* ============================================================
   CMS_AUTONOS — Auto-Number Configuration Mutations
   ============================================================ */



PRINT 'COMMON_WRITE_PROCEDURES compiled successfully.'
GO
