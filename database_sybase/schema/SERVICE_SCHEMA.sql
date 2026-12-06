/* ============================================================
   FILE    : SERVICE_SCHEMA.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   MODULE  : Service Catalog (Breakfast / Lunch / Dinner)
   TABLES  : CMS_SERVICE, CMS_SERVHIST
   ORDER   : Execute THIRTEENTH (after COMMON_SCHEMA.sql and USER_SCHEMA.sql)
   NOTES   :
   - TIME type supported in ASE 15.7+. If ODBC driver issues
     arise, replace with VARCHAR(8) 'HH:MM:SS'.
   - CHECK constraint on DEFEND > DEFSTART preserved.
   - CMS_SERVHIST keeps IDENTITY PK (MySQL AUTO_INCREMENT parity);
     never attach INSERT triggers on CMS_SERVICE that touch audit
     tables, so @@IDENTITY remains safe after parent INSERT.
   ============================================================ */

USE CMS_DB
GO

-- Drop in reverse dependency order
IF OBJECT_ID('dbo.CMS_SERVHIST') IS NOT NULL
    DROP TABLE dbo.CMS_SERVHIST
GO

IF OBJECT_ID('dbo.CMS_SERVICE') IS NOT NULL
    DROP TABLE dbo.CMS_SERVICE
GO

-- ============================================================
-- CMS_SERVICE
-- Global service catalog: Breakfast, Lunch, Dinner, etc.
-- Canteen scoping is done at CMS_DAYSLOT level.
-- ============================================================
CREATE TABLE dbo.CMS_SERVICE (
    SERVICEID INT          IDENTITY,
    SERVCODE  VARCHAR(20)  NOT NULL,
    SERVNAME  VARCHAR(100) NOT NULL,
    DEFSTART  TIME         NOT NULL,
    DEFEND    TIME         NOT NULL,
    STATUSID  INT          DEFAULT 10 NOT NULL,
    CREATEDBY INT          NOT NULL,
    CREATEDAT DATETIME     DEFAULT GETDATE() NOT NULL,
    UPDATEDAT DATETIME     NULL,
    PRIMARY KEY (SERVICEID),
    CONSTRAINT CK_SERV_TIME CHECK (DEFEND > DEFSTART)
)
LOCK DATAROWS
GO

CREATE UNIQUE INDEX UQ_SERV_CODE
    ON dbo.CMS_SERVICE (SERVCODE)
GO

CREATE INDEX IX_SERV_STATUSID
    ON dbo.CMS_SERVICE (STATUSID)
GO

ALTER TABLE dbo.CMS_SERVICE
    ADD CONSTRAINT FK_SERV_BY
    FOREIGN KEY (CREATEDBY) REFERENCES dbo.CMS_USER(USERID)
GO

ALTER TABLE dbo.CMS_SERVICE
    ADD CONSTRAINT FK_SERV_STATUS
    FOREIGN KEY (STATUSID) REFERENCES dbo.CMS_STATUS(STATUSID)
GO

CREATE TRIGGER dbo.TR_CMS_SERVICE_UPD
ON dbo.CMS_SERVICE
FOR UPDATE
AS
BEGIN
    IF @@ROWCOUNT = 0 RETURN
    IF NOT UPDATE(UPDATEDAT)
    BEGIN
        UPDATE dbo.CMS_SERVICE
        SET UPDATEDAT = GETDATE()
        FROM dbo.CMS_SERVICE, inserted
        WHERE dbo.CMS_SERVICE.SERVICEID = inserted.SERVICEID
    END
END
GO

-- ============================================================
-- CMS_SERVHIST
-- Audit trail for service changes (IDENTITY PK preserved for SPs).
-- ============================================================
CREATE TABLE dbo.CMS_SERVHIST (
    SERVHISTID INT          IDENTITY,
    SERVICEID  INT          NOT NULL,
    SERVCODE   VARCHAR(20)  NOT NULL,
    SERVNAME   VARCHAR(100) NOT NULL,
    DEFSTART   TIME         NOT NULL,
    DEFEND     TIME         NOT NULL,
    VALIDFROM  DATETIME     NULL,
    VALIDUNTIL DATETIME     NULL,
    STATUSID   INT          NOT NULL,
    CHANGEDBY  INT          NOT NULL,
    CHANGEDAT  DATETIME     DEFAULT GETDATE() NOT NULL,
    CHGREASON  VARCHAR(255) NULL,
    PRIMARY KEY (SERVHISTID)
)
LOCK DATAROWS
GO

CREATE INDEX IX_SH_SERVICEID
    ON dbo.CMS_SERVHIST (SERVICEID)
GO

CREATE INDEX IX_SH_STATUSID
    ON dbo.CMS_SERVHIST (STATUSID)
GO

ALTER TABLE dbo.CMS_SERVHIST
    ADD CONSTRAINT FK_SH_SERV
    FOREIGN KEY (SERVICEID) REFERENCES dbo.CMS_SERVICE(SERVICEID)
GO

ALTER TABLE dbo.CMS_SERVHIST
    ADD CONSTRAINT FK_SH_BY
    FOREIGN KEY (CHANGEDBY) REFERENCES dbo.CMS_USER(USERID)
GO

ALTER TABLE dbo.CMS_SERVHIST
    ADD CONSTRAINT FK_SH_STATUS
    FOREIGN KEY (STATUSID) REFERENCES dbo.CMS_STATUS(STATUSID)
GO

PRINT 'SERVICE_SCHEMA created successfully.'
GO
