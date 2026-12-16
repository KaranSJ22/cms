/* ============================================================
   FILE    : COWAA_VEMP_SCHEMA.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   MODULE  : HR Master Dummy Tables & View (Temporary for CMS_DB)
   OBJECTS : cowaa.VIAD_EMPLOYEE, cowaa.TBAD_EMPPHONENUMBER, cowaa.CMS_VEMP
   ORDER   : Execute right after 00_INIT_DATABASE.sql
   NOTES   :
   - Temporary dev/staging shim inside CMS_DB so all procedures
     and queries reference the exact production view name:
       cowaa.CMS_VEMP
   - Production runs directly inside the cowaa database where
     cowaa.VIAD_EMPLOYEE and cowaa.TBAD_EMPPHONENUMBER already exist
     (skip this file in production; deploy only the view if needed).
   - EMPLOYEECODE is strictly 7 characters and matches LOGINID.
   ============================================================ */

USE CMS_DB
GO

IF NOT EXISTS (SELECT 1 FROM dbo.sysusers WHERE name = 'cowaagroup')
    EXEC sp_addgroup 'cowaagroup'
GO

IF NOT EXISTS (SELECT 1 FROM master.dbo.syslogins WHERE name = 'cowaa')
    EXEC sp_addlogin 'cowaa', 'CowaaPass123!', 'CMS_DB'
GO

IF USER_ID('cowaa') IS NULL
    EXEC sp_adduser 'cowaa', 'cowaa', 'cowaagroup'
GO

IF OBJECT_ID('cowaa.CMS_VEMP') IS NOT NULL
    DROP VIEW cowaa.CMS_VEMP
GO

IF OBJECT_ID('cowaa.TBAD_EMPPHONENUMBER') IS NOT NULL
    DROP TABLE cowaa.TBAD_EMPPHONENUMBER
GO

IF OBJECT_ID('cowaa.VIAD_EMPLOYEE') IS NOT NULL
    DROP TABLE cowaa.VIAD_EMPLOYEE
GO

CREATE TABLE cowaa.VIAD_EMPLOYEE (
    EMPLOYEECODE    VARCHAR(7)   NOT NULL,
    SALUTATIONCODE  VARCHAR(15)  NULL,
    EMPLOYEENAME    VARCHAR(120) NOT NULL,
    SERVICESTATCODE VARCHAR(20)  NULL,
    GRADECODE       VARCHAR(4)   NOT NULL,
    DESGCODE        VARCHAR(20)  NULL,
    DESGSHORTNAME   VARCHAR(50)  NULL,
    DESGFULLNAME    VARCHAR(100) NULL,
    DIVNCODE        VARCHAR(20)  NULL,
    DIVNSHORTNAME   VARCHAR(50)  NULL,
    DIVNFULLNAME    VARCHAR(100) NULL,
    SECTIONCODE     VARCHAR(20)  NULL,
    SECTIONSHNAME   VARCHAR(50)  NULL,
    SECTIONFULLNAME VARCHAR(100) NULL,
    CENTRECODE      VARCHAR(20)  NULL,
    CENTRESHORTNAME VARCHAR(50)  NULL,
    PRIMARY KEY (EMPLOYEECODE),
    CONSTRAINT CK_VIAD_EMPCODE_LEN CHECK (CHAR_LENGTH(LTRIM(RTRIM(EMPLOYEECODE))) = 7)
)
LOCK DATAROWS
GO

CREATE TABLE cowaa.TBAD_EMPPHONENUMBER (
    EMPLOYEECODE VARCHAR(7)   NOT NULL,
    EMAILIDOFFC  VARCHAR(120) NULL,
    PRIMARY KEY (EMPLOYEECODE),
    CONSTRAINT CK_TBAD_EMPCODE_LEN CHECK (CHAR_LENGTH(LTRIM(RTRIM(EMPLOYEECODE))) = 7)
)
LOCK DATAROWS
GO

CREATE VIEW cowaa.CMS_VEMP
AS
SELECT E.EMPLOYEECODE,
       E.SALUTATIONCODE,
       E.EMPLOYEENAME,
       E.SERVICESTATCODE,
       E.GRADECODE,
       E.DESGCODE,
       E.DESGSHORTNAME,
       E.DESGFULLNAME,
       E.DIVNCODE,
       E.DIVNSHORTNAME,
       E.DIVNFULLNAME,
       E.SECTIONCODE,
       E.SECTIONSHNAME,
       E.SECTIONFULLNAME,
       E.CENTRECODE,
       E.CENTRESHORTNAME,
       P.EMAILIDOFFC
FROM   cowaa.VIAD_EMPLOYEE E
LEFT JOIN cowaa.TBAD_EMPPHONENUMBER P
       ON P.EMPLOYEECODE = E.EMPLOYEECODE
GO

GRANT SELECT ON cowaa.CMS_VEMP TO cowaagroup
GO

GRANT SELECT ON cowaa.CMS_VEMP TO PUBLIC
GO

PRINT 'COWAA_VEMP_SCHEMA created successfully.'
GO
