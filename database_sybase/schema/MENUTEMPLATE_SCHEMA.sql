/* ============================================================
   FILE    : MENUTEMPLATE_SCHEMA.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   MODULE  : Weekly Rotational Menu Templates
   TABLES  : CMS_MENUTPL, CMS_MENUTPLDT
   ORDER   : Execute FIFTEENTH (after MENUITEM_PRICE_SCHEMA.sql and
             CANTEEN_SCHEMA.sql)
   NOTES   :
   - Templates allow canteen managers to define a named
     weekly meal plan and materialise it into CMS_DAYMENU
     rows via CMSGENWEEKLYMENU_BATCH.
   - WEEKDAY: 1=Mon..7=Sun (matching DATEPART(weekday) adjusted
     per @@DATEFIRST=1). NULL = ad-hoc / festival-day template.
   - CRITICAL: MySQL WEEKDAY() vs Sybase DATEPART(weekday,...):
     See migration plan Â§4.8. All WEEKDAY comparisons in SPs
     must use: DATEPART(weekday, date) - 1 when @@DATEFIRST=2
     (Monday start). Confirm @@DATEFIRST at SP execution time.
   - ISSPECIAL / ISPREBOOK / ISKIOSK: TINYINT(1) -> TINYINT.
   - CHECK constraints on WEEKDAY, MAXQTY, DEFAVAILQTY, and channels.
   - DEFAVAILQTY NULL means unlimited daily capacity (MySQL parity).
   - Composite unique on (CANTEENID, SERVICEID, TPLNAME).
   ============================================================ */

USE CMS_DB
GO

-- Drop in reverse dependency order
IF OBJECT_ID('dbo.CMS_MENUTPLDT') IS NOT NULL
    DROP TABLE dbo.CMS_MENUTPLDT
GO

IF OBJECT_ID('dbo.CMS_MENUTPL') IS NOT NULL
    DROP TABLE dbo.CMS_MENUTPL
GO

-- ============================================================
-- CMS_MENUTPL (Template Header)
-- Named template scoped to a canteen + service combination.
-- ============================================================
CREATE TABLE dbo.CMS_MENUTPL (
    MENUTPLID INT          IDENTITY,
    CANTEENID INT          NOT NULL,
    SERVICEID INT          NOT NULL,
    TPLNAME   VARCHAR(80)  NOT NULL,
    WEEKDAY   TINYINT      NULL,
    STATUSID  INT          DEFAULT 10 NOT NULL,
    CREATEDBY INT          NOT NULL,
    CREATEDAT DATETIME     DEFAULT GETDATE() NOT NULL,
    UPDATEDAT DATETIME     NULL,
    PRIMARY KEY (MENUTPLID),
    CONSTRAINT CK_MTPL_WEEKDAY CHECK (WEEKDAY IS NULL OR (WEEKDAY >= 1 AND WEEKDAY <= 7))
)
LOCK DATAROWS
GO

-- Composite unique: one template name per canteen-service pair
CREATE UNIQUE INDEX UQ_MENUTPL
    ON dbo.CMS_MENUTPL (CANTEENID, SERVICEID, TPLNAME)
GO

CREATE INDEX IX_MTPL_SERVICEID
    ON dbo.CMS_MENUTPL (SERVICEID)
GO

CREATE INDEX IX_MTPL_STATUSID
    ON dbo.CMS_MENUTPL (STATUSID)
GO

ALTER TABLE dbo.CMS_MENUTPL
    ADD CONSTRAINT FK_MTPL_CAN
    FOREIGN KEY (CANTEENID) REFERENCES dbo.CMS_CANTEEN(CANTEENID)
GO

ALTER TABLE dbo.CMS_MENUTPL
    ADD CONSTRAINT FK_MTPL_SERV
    FOREIGN KEY (SERVICEID) REFERENCES dbo.CMS_SERVICE(SERVICEID)
GO

ALTER TABLE dbo.CMS_MENUTPL
    ADD CONSTRAINT FK_MTPL_BY
    FOREIGN KEY (CREATEDBY) REFERENCES dbo.CMS_USER(USERID)
GO

ALTER TABLE dbo.CMS_MENUTPL
    ADD CONSTRAINT FK_MTPL_STATUS
    FOREIGN KEY (STATUSID) REFERENCES dbo.CMS_STATUS(STATUSID)
GO

CREATE TRIGGER dbo.TR_CMS_MENUTPL_UPD
ON dbo.CMS_MENUTPL
FOR UPDATE
AS
BEGIN
    IF @@ROWCOUNT = 0 RETURN
    IF NOT UPDATE(UPDATEDAT)
    BEGIN
        UPDATE dbo.CMS_MENUTPL
        SET UPDATEDAT = GETDATE()
        FROM dbo.CMS_MENUTPL, inserted
        WHERE dbo.CMS_MENUTPL.MENUTPLID = inserted.MENUTPLID
    END
END
GO

-- ============================================================
-- CMS_MENUTPLDT (Template Line Items)
-- Each row is one food item in the template, with its
-- prebook / kiosk flags and default available quantity.
-- ============================================================
CREATE TABLE dbo.CMS_MENUTPLDT (
    MENUTPLDTID INT     IDENTITY,
    MENUTPLID   INT     NOT NULL,
    MENUITEMID  INT     NOT NULL,
    ISSPECIAL   TINYINT DEFAULT 0 NOT NULL,
    ISPREBOOK   TINYINT DEFAULT 1 NOT NULL,
    ISKIOSK     TINYINT DEFAULT 1 NOT NULL,
    MAXQTY      INT     DEFAULT 1 NOT NULL,
    DEFAVAILQTY INT     NULL,
    PRIMARY KEY (MENUTPLDTID),
    CONSTRAINT CK_MTPLDT_QTY CHECK (MAXQTY >= 1 AND (DEFAVAILQTY IS NULL OR DEFAVAILQTY >= 0)),
    CONSTRAINT CK_MTPLDT_CHANNELS CHECK (ISSPECIAL IN (0, 1) AND ISPREBOOK IN (0, 1) AND ISKIOSK IN (0, 1))
)
LOCK DATAROWS
GO

-- Composite unique: one item entry per template
CREATE UNIQUE INDEX UQ_MTPLDT
    ON dbo.CMS_MENUTPLDT (MENUTPLID, MENUITEMID)
GO

CREATE INDEX IX_MTPLDT_ITEMID
    ON dbo.CMS_MENUTPLDT (MENUITEMID)
GO

ALTER TABLE dbo.CMS_MENUTPLDT
    ADD CONSTRAINT FK_MTPLDT_TPL
    FOREIGN KEY (MENUTPLID) REFERENCES dbo.CMS_MENUTPL(MENUTPLID)
GO

ALTER TABLE dbo.CMS_MENUTPLDT
    ADD CONSTRAINT FK_MTPLDT_ITEM
    FOREIGN KEY (MENUITEMID) REFERENCES dbo.CMS_MENUITEM(MENUITEMID)
GO

PRINT 'MENUTEMPLATE_SCHEMA created successfully.'
GO
