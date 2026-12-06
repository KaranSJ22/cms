/* ============================================================
   FILE    : ROLE_SCHEMA.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   MODULE  : RBAC Role Catalog
   TABLES  : CMS_ROLE
   ORDER   : Execute FIFTH (after CANTEEN_SCHEMA.sql,
             before CANTEENROLE_SCHEMA.sql)
   NOTES   : ISACTIVE TINYINT(1) -> ISACTIVE TINYINT (Sybase).
   ============================================================ */

USE CMS_DB
GO

-- Remove testing-only objects absent from the MySQL schema.
IF OBJECT_ID('dbo.CMS_ROLESCREEN') IS NOT NULL DROP TABLE dbo.CMS_ROLESCREEN
GO
IF OBJECT_ID('dbo.CMS_SCREEN') IS NOT NULL DROP TABLE dbo.CMS_SCREEN
GO

IF OBJECT_ID('dbo.CMS_ROLE') IS NOT NULL
    DROP TABLE dbo.CMS_ROLE
GO

-- ============================================================
-- CMS_ROLE
-- RBAC role definitions: ADMIN, CANTEEN_MGR, CASHIER, etc.
-- ============================================================
CREATE TABLE dbo.CMS_ROLE (
    ROLEID    INT          IDENTITY,
    ROLECODE  VARCHAR(50)  NOT NULL,
    ROLENAME  VARCHAR(100) NOT NULL,
    DESCR     VARCHAR(255) NULL,
    ISACTIVE  TINYINT      DEFAULT 1 NOT NULL,
    CREATEDBY INT          NULL,
    CREATEDAT DATETIME     DEFAULT GETDATE() NOT NULL,
    UPDATEDAT DATETIME     NULL,
    PRIMARY KEY (ROLEID),
    CONSTRAINT CK_ROLE_ISACTIVE CHECK (ISACTIVE IN (0, 1))
)
LOCK DATAROWS
GO

CREATE UNIQUE INDEX UQ_ROLE_CODE
    ON dbo.CMS_ROLE (ROLECODE)
GO

ALTER TABLE dbo.CMS_ROLE
    ADD CONSTRAINT FK_ROLE_CREATEDBY
    FOREIGN KEY (CREATEDBY) REFERENCES dbo.CMS_USER(USERID)
GO

CREATE TRIGGER dbo.TR_CMS_ROLE_UPD
ON dbo.CMS_ROLE
FOR UPDATE
AS
BEGIN
    IF @@ROWCOUNT = 0 RETURN
    IF NOT UPDATE(UPDATEDAT)
    BEGIN
        UPDATE dbo.CMS_ROLE
        SET UPDATEDAT = GETDATE()
        FROM dbo.CMS_ROLE, inserted
        WHERE dbo.CMS_ROLE.ROLEID = inserted.ROLEID
    END
END
GO

PRINT 'ROLE_SCHEMA created successfully.'
GO
