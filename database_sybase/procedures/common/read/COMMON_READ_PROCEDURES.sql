/* ============================================================
   FILE    : COMMON_READ_PROCEDURES.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   DOMAIN  : Common / System Configuration (Read)
   PROCEDURES:
     CMSGETSTATUS     — Fetch single status by ID
     CMSLISTSTATUS    — List statuses, optionally by group
     CMSGETCUSTTYPE   — Fetch single customer type by ID
     CMSLISTCUSTTYPE  — List all customer types
     CMSLISTAUTONO    — List all auto-number configs
   DIALECT CHANGES vs MySQL:
     - DELIMITER $$ / DELIMITER ; removed; use GO.
     - IN param prefix removed; @P prefix added.
     - SELECT INTO → SELECT @VAR = col FROM ...
     - No DECLARE EXIT HANDLER; @@error checked post-DML.
     - SET NOCOUNT ON mandatory in every procedure.
     - CMS_ROLESCN renamed CMS_ROLESCREEN (schema name used).
   ============================================================ */

USE CMS_DB
GO

IF OBJECT_ID('dbo.CMSLISTROLESCN') IS NOT NULL DROP PROCEDURE dbo.CMSLISTROLESCN
GO
IF OBJECT_ID('dbo.CMSGETSCREEN') IS NOT NULL DROP PROCEDURE dbo.CMSGETSCREEN
GO
IF OBJECT_ID('dbo.CMSLISTSCREEN') IS NOT NULL DROP PROCEDURE dbo.CMSLISTSCREEN
GO
IF OBJECT_ID('dbo.CMSGETROLESCN') IS NOT NULL DROP PROCEDURE dbo.CMSGETROLESCN
GO

-- ============================================================
IF OBJECT_ID('dbo.CMSPING') IS NOT NULL DROP PROCEDURE dbo.CMSPING
GO
CREATE PROCEDURE dbo.CMSPING
AS
BEGIN
    SET NOCOUNT ON
    SELECT 1 AS RESULT
    RETURN 0
END
GO

-- ============================================================
IF OBJECT_ID('dbo.CMSGETSTATUS') IS NOT NULL DROP PROCEDURE dbo.CMSGETSTATUS
GO
CREATE PROCEDURE dbo.CMSGETSTATUS
    @PSTATUSID INT
AS
BEGIN
    SET NOCOUNT ON
    SELECT STATUSID, STATUSCODE, STATUSNAME, STATUSGRP,
           DESCR, ISACTIVE, CREATEDAT, UPDATEDAT
    FROM   dbo.CMS_STATUS
    WHERE  STATUSID = @PSTATUSID
    RETURN 0
END
GO

-- ============================================================
IF OBJECT_ID('dbo.CMSLISTSTATUS') IS NOT NULL DROP PROCEDURE dbo.CMSLISTSTATUS
GO
CREATE PROCEDURE dbo.CMSLISTSTATUS
    @PSTATUSGRP VARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON
    SELECT STATUSID, STATUSCODE, STATUSNAME, STATUSGRP,
           DESCR, ISACTIVE, CREATEDAT, UPDATEDAT
    FROM   dbo.CMS_STATUS
    WHERE  (@PSTATUSGRP IS NULL OR STATUSGRP = @PSTATUSGRP)
    ORDER BY STATUSGRP, STATUSCODE
    RETURN 0
END
GO

-- ============================================================
IF OBJECT_ID('dbo.CMSGETCUSTTYPE') IS NOT NULL DROP PROCEDURE dbo.CMSGETCUSTTYPE
GO
CREATE PROCEDURE dbo.CMSGETCUSTTYPE
    @PCTYPEID INT
AS
BEGIN
    SET NOCOUNT ON
    SELECT CTYPEID, CTYPECODE, CTYPENAME, DESCR,
           ISACTIVE, CREATEDAT, UPDATEDAT
    FROM   dbo.CMS_CUSTTYPE
    WHERE  CTYPEID = @PCTYPEID
    RETURN 0
END
GO

-- ============================================================
IF OBJECT_ID('dbo.CMSLISTCUSTTYPE') IS NOT NULL DROP PROCEDURE dbo.CMSLISTCUSTTYPE
GO
CREATE PROCEDURE dbo.CMSLISTCUSTTYPE
AS
BEGIN
    SET NOCOUNT ON
    SELECT CTYPEID, CTYPECODE, CTYPENAME, DESCR,
           ISACTIVE, CREATEDAT, UPDATEDAT
    FROM   dbo.CMS_CUSTTYPE
    ORDER BY CTYPECODE
    RETURN 0
END
GO

-- ============================================================
-- CMSLISTAUTONO: list all auto-number configurations.
-- NOTE: MySQL source selected non-existent column STATUS;
--       corrected to STATUSID (actual column name in schema).
-- ============================================================
IF OBJECT_ID('dbo.CMSLISTAUTONO') IS NOT NULL DROP PROCEDURE dbo.CMSLISTAUTONO
GO
CREATE PROCEDURE dbo.CMSLISTAUTONO
AS
BEGIN
    SET NOCOUNT ON
    SELECT AUTONOID, TBLNAME, DATAITEM, ITEMLEN, FLDTYPE,
           PREFIXCHAR, STARTNO, STARTDATE, LASTNO, STATUSID AS STATUS,
           STATUSID, CREATEDBY, CREATEDAT, UPDATEDAT
    FROM   dbo.CMS_AUTONOS
    ORDER BY TBLNAME, DATAITEM
    RETURN 0
END
GO

PRINT 'COMMON_READ_PROCEDURES compiled successfully.'
GO
