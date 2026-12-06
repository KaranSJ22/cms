/* ============================================================
   FILE    : IDENTITY_WRITE_PROCEDURES.sql
   ENGINE  : SAP Sybase ASE 16.0 
   DOMAIN  : Identity — User, Customer, Profile, Role,
             Credential (Write/Mutation)
   PROCEDURES:
     CMSADDUSER         — Insert user
     CMSUPDUSER         — Update user details
     CMSCHANGEPWD       — Change password hash
     CMSACTUSER         — Activate user
     CMSDEACTUSER       — Deactivate user
     CMSADDCUST         — Add customer record
     CMSUPDCUST         — Update customer record
     CMSACTCUST         — Activate customer (STATUSID=10)
     CMSDEACTCUST       — Deactivate customer (STATUSID=11)
     CMSADDPERM         — Add permanent-emp profile
     CMSUPDPERM         — Update permanent-emp profile
     CMSADDCONT         — Add contractor profile
     CMSUPDCONT         — Update contractor profile
     CMSADDOCE          — Add OCE employee profile
     CMSUPDOCE          — Update OCE employee profile
     CMSADDVIS          — Add visitor profile
     CMSUPDVIS          — Update visitor profile
     CMSREGPERM         — Composite: register permanent employee
     CMSREGCONT         — Composite: register contractor
     CMSREGOCE          — Composite: register OCE employee
     CMSREGVIS          — Composite: register visitor
     CMSADDROLE         — Insert RBAC role
     CMSUPDROL          — Update role
     CMSACTROL          — Activate role
     CMSDEACTROL        — Deactivate role
     CMSASSIGNCANROL    — Assign canteen role (upsert)
     CMSREMOVECANROL    — Deactivate canteen role
     CMSASSIGNCONSROL   — Assign consumer role (upsert)
     CMSREMOVECONSROL   — Deactivate consumer role
     CMSADDACCKEY       — Add access key
     CMSUPDACCKEY       — Update access key
     CMSACTACCKEY       — Activate access key (STATUSID=10)
     CMSDEACTACCKEY     — Deactivate access key (STATUSID=11)
   DIALECT CHANGES vs MySQL:
     - DECLARE EXIT HANDLER → @@error checks post-DML.
     - SIGNAL SQLSTATE → RAISERROR + RETURN 1.
     - LAST_INSERT_ID() → @@IDENTITY captured immediately.
     - START TRANSACTION / COMMIT → BEGIN/COMMIT TRANSACTION.
     - SELECT COUNT(*) INTO var → SELECT @var = COUNT(*) FROM.
     - ON DUPLICATE KEY UPDATE → IF EXISTS (HOLDLOCK)...ELSE INSERT.
     - SET var = val → SELECT @var = val.
     - TRIM() → LTRIM(RTRIM()).
     - CURRENT_TIMESTAMP → GETDATE().
     - DATE params → DATETIME (midnight-normalised in callers).
     - ELSEIF → END IF; IF (new block, Sybase has no ELSEIF).
     - SET NOCOUNT ON mandatory.
   ============================================================ */

USE CMS_DB
GO

/* ============================================================
   1. USER MODIFICATION PROCEDURES
   ============================================================ */






/* ============================================================
   2. CUSTOMER MODIFICATION PROCEDURES
   MySQL ELSEIF chains → nested IF / SELECT lookup pattern
   ============================================================ */





/* ============================================================
   3. PROFILE MODIFICATION PROCEDURES
   ============================================================ */









/* ============================================================
   4. COMPOSITE REGISTRATION PROCEDURES
   All 4 are single-transaction multi-INSERT routines.
   @@IDENTITY captured immediately after each INSERT.
   ============================================================ */





/* ============================================================
   5. ROLE MODIFICATION PROCEDURES
   ============================================================ */





-- ============================================================
-- CMSASSIGNCANROL
-- ON DUPLICATE KEY UPDATE → IF EXISTS (HOLDLOCK)...ELSE INSERT
-- ============================================================




/* ============================================================
   6. ACCESS KEY MODIFICATION PROCEDURES
   ============================================================ */





PRINT 'IDENTITY_WRITE_PROCEDURES compiled successfully.'
GO

