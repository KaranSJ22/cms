/* ============================================================
   FILE    : SEED_MIN_PROD.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   PURPOSE : Minimal production seed script (single file).
             Seeds ONLY required system lookups + 1 SYSADM user:
               1. CMS_STATUS   (26 lifecycle & transaction states)
               2. CMS_ROLE     (SYSADM, CNTMGR, CNTAST, CNTSTF)
               3. CMS_CUSTTYPE (PRM, CNT, OCE, VIS, OFF)
               4. CMS_BOOKTYPE (PB, KS, WI)
               5. CMS_LVLMAP   (Grade -> L1 / L2 official approval tier)
               6. CMS_AUTONOS  (Auto-number counters)
               7. Bootstrap SYSADM user (LOGINID = 'admin') + CMS_USERROLE

   NOTES   :
   - Single USE statement at the top — change 'cowaa' to your target DB name.
   - Run AFTER RUN_ALL_SCHEMA.sql and RUN_ALL_PROCEDURES.sql.
   - Before running, replace __SYSADM_BCRYPT_HASH__ with a bcrypt hash
     generated on the target Rocky Linux machine (see Runbook Phase 1).
   - Safe & idempotent: never overwrites an existing 'admin' user.
   ============================================================ */

USE cowaa
GO

-- ============================================================
-- 1. MASTER STATUSES (dbo.CMS_STATUS)
-- ============================================================
IF OBJECT_ID('dbo.TMP_SEED_ONE_STATUS') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ONE_STATUS
GO

CREATE PROCEDURE dbo.TMP_SEED_ONE_STATUS
    @PSTATUSID   INT,
    @PSTATUSCODE VARCHAR(10),
    @PSTATUSNAME VARCHAR(50),
    @PSTATUSGRP  VARCHAR(30),
    @PDESCR      VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON
    IF EXISTS (SELECT 1 FROM dbo.CMS_STATUS WHERE STATUSID = @PSTATUSID)
        EXEC dbo.CMSUPDSTATUS @PSTATUSID, @PSTATUSNAME, @PSTATUSGRP, @PDESCR
    ELSE
        EXEC dbo.CMSADDSTATUS @PSTATUSID, @PSTATUSCODE, @PSTATUSNAME, @PSTATUSGRP, @PDESCR
END
GO

EXEC dbo.TMP_SEED_ONE_STATUS 10, 'ACT',    'Active',             'SYS',          'System object is active and available'
EXEC dbo.TMP_SEED_ONE_STATUS 11, 'DIS',    'Disabled',           'SYS',          'System object is disabled'

EXEC dbo.TMP_SEED_ONE_STATUS 20, 'DRF',    'Draft',              'MENU_APPR',    'Menu is being prepared'
EXEC dbo.TMP_SEED_ONE_STATUS 21, 'PEN',    'Pending Approval',   'MENU_APPR',    'Submitted to manager'
EXEC dbo.TMP_SEED_ONE_STATUS 22, 'APR',    'Approved',           'MENU_APPR',    'Menu is finalized'
EXEC dbo.TMP_SEED_ONE_STATUS 23, 'REJ',    'Rejected',           'MENU_APPR',    'Sent back for changes'

EXEC dbo.TMP_SEED_ONE_STATUS 30, 'CRT',    'Created',            'BOOKING',      'Booking confirmed'
EXEC dbo.TMP_SEED_ONE_STATUS 32, 'SRV',    'Served',             'BOOKING',      'Item delivered to customer'
EXEC dbo.TMP_SEED_ONE_STATUS 33, 'CAN',    'Cancelled',          'BOOKING',      'Cancelled by customer or admin'
EXEC dbo.TMP_SEED_ONE_STATUS 34, 'NOS',    'No Show',            'BOOKING',      'Time elapsed without claiming'

EXEC dbo.TMP_SEED_ONE_STATUS 35, 'SUB',    'Submitted',          'OFF_BOOK',     'Official booking submitted, pending approver'
EXEC dbo.TMP_SEED_ONE_STATUS 36, 'PENMGR', 'Pending Manager',    'OFF_BOOK',     'Approved by approver, pending canteen manager'
EXEC dbo.TMP_SEED_ONE_STATUS 37, 'CNF',    'Confirmed',          'OFF_BOOK',     'Confirmed by canteen manager'
EXEC dbo.TMP_SEED_ONE_STATUS 38, 'REJ',    'Rejected',           'OFF_BOOK',     'Rejected by approver or manager'
EXEC dbo.TMP_SEED_ONE_STATUS 61, 'RDY',    'Ready for Dispatch', 'OFF_BOOK',     'Packed and ready for delivery runner'
EXEC dbo.TMP_SEED_ONE_STATUS 62, 'DISP',   'Dispatched',         'OFF_BOOK',     'Dispatched / In transit to event venue'
EXEC dbo.TMP_SEED_ONE_STATUS 63, 'DELV',   'Delivered',          'OFF_BOOK',     'Delivered and fulfilled at event venue'

EXEC dbo.TMP_SEED_ONE_STATUS 40, 'DEP',    'Deposit',            'WALLET_TXN',   'Funds added to wallet'
EXEC dbo.TMP_SEED_ONE_STATUS 41, 'WTH',    'Withdrawal',         'WALLET_TXN',   'Funds withdrawn/refunded to user'
EXEC dbo.TMP_SEED_ONE_STATUS 42, 'HLD',    'Hold',               'WALLET_TXN',   'Funds locked for advance booking'
EXEC dbo.TMP_SEED_ONE_STATUS 43, 'REL',    'Release',            'WALLET_TXN',   'Funds unlocked due to cancellation'
EXEC dbo.TMP_SEED_ONE_STATUS 44, 'DBT',    'Debit',              'WALLET_TXN',   'Funds permanently deducted for served meal or no-show'

EXEC dbo.TMP_SEED_ONE_STATUS 50, 'REQ',    'Requested',          'WITHDRAW_REQ', 'Withdrawal requested by user'
EXEC dbo.TMP_SEED_ONE_STATUS 51, 'COM',    'Completed',          'WITHDRAW_REQ', 'Withdrawal processed and completed'
EXEC dbo.TMP_SEED_ONE_STATUS 52, 'REJ',    'Rejected',           'WITHDRAW_REQ', 'Withdrawal request rejected'
EXEC dbo.TMP_SEED_ONE_STATUS 53, 'CAN',    'Cancelled',          'WITHDRAW_REQ', 'Withdrawal request cancelled by user'
GO

DROP PROCEDURE dbo.TMP_SEED_ONE_STATUS
GO

-- ============================================================
-- 2. ROLES (dbo.CMS_ROLE)
-- ============================================================
SET IDENTITY_INSERT dbo.CMS_ROLE ON
GO

IF EXISTS (SELECT 1 FROM dbo.CMS_ROLE WHERE ROLEID = 1)
    UPDATE dbo.CMS_ROLE SET ROLECODE = 'SYSADM', ROLENAME = 'System Administrator', DESCR = 'Full system access' WHERE ROLEID = 1
ELSE
    INSERT INTO dbo.CMS_ROLE (ROLEID, ROLECODE, ROLENAME, DESCR) VALUES (1, 'SYSADM', 'System Administrator', 'Full system access')

IF EXISTS (SELECT 1 FROM dbo.CMS_ROLE WHERE ROLEID = 2)
    UPDATE dbo.CMS_ROLE SET ROLECODE = 'CNTMGR', ROLENAME = 'Canteen Manager', DESCR = 'Manages canteen operations, menus, and approvals' WHERE ROLEID = 2
ELSE
    INSERT INTO dbo.CMS_ROLE (ROLEID, ROLECODE, ROLENAME, DESCR) VALUES (2, 'CNTMGR', 'Canteen Manager', 'Manages canteen operations, menus, and approvals')

IF EXISTS (SELECT 1 FROM dbo.CMS_ROLE WHERE ROLEID = 3)
    UPDATE dbo.CMS_ROLE SET ROLECODE = 'CNTAST', ROLENAME = 'Canteen Assistant', DESCR = 'Assists manager with templates and reporting' WHERE ROLEID = 3
ELSE
    INSERT INTO dbo.CMS_ROLE (ROLEID, ROLECODE, ROLENAME, DESCR) VALUES (3, 'CNTAST', 'Canteen Assistant', 'Assists manager with templates and reporting')

IF EXISTS (SELECT 1 FROM dbo.CMS_ROLE WHERE ROLEID = 4)
    UPDATE dbo.CMS_ROLE SET ROLECODE = 'CNTSTF', ROLENAME = 'Canteen Staff', DESCR = 'Serving counter kiosk operator' WHERE ROLEID = 4
ELSE
    INSERT INTO dbo.CMS_ROLE (ROLEID, ROLECODE, ROLENAME, DESCR) VALUES (4, 'CNTSTF', 'Canteen Staff', 'Serving counter kiosk operator')

SET IDENTITY_INSERT dbo.CMS_ROLE OFF
GO

-- ============================================================
-- 3. CUSTOMER TYPES (dbo.CMS_CUSTTYPE)
-- ============================================================
SET IDENTITY_INSERT dbo.CMS_CUSTTYPE ON
GO

IF EXISTS (SELECT 1 FROM dbo.CMS_CUSTTYPE WHERE CTYPEID = 1)
    UPDATE dbo.CMS_CUSTTYPE SET CTYPECODE = 'PRM', CTYPENAME = 'Permanent Employee', DESCR = 'Permanent Staff' WHERE CTYPEID = 1
ELSE
    INSERT INTO dbo.CMS_CUSTTYPE (CTYPEID, CTYPECODE, CTYPENAME, DESCR) VALUES (1, 'PRM', 'Permanent Employee', 'Permanent Staff')

IF EXISTS (SELECT 1 FROM dbo.CMS_CUSTTYPE WHERE CTYPEID = 2)
    UPDATE dbo.CMS_CUSTTYPE SET CTYPECODE = 'CNT', CTYPENAME = 'Contract Employee', DESCR = 'Contract Staff' WHERE CTYPEID = 2
ELSE
    INSERT INTO dbo.CMS_CUSTTYPE (CTYPEID, CTYPECODE, CTYPENAME, DESCR) VALUES (2, 'CNT', 'Contract Employee', 'Contract Staff')

IF EXISTS (SELECT 1 FROM dbo.CMS_CUSTTYPE WHERE CTYPEID = 3)
    UPDATE dbo.CMS_CUSTTYPE SET CTYPECODE = 'OCE', CTYPENAME = 'Other Center Employee', DESCR = 'Other Center Staff' WHERE CTYPEID = 3
ELSE
    INSERT INTO dbo.CMS_CUSTTYPE (CTYPEID, CTYPECODE, CTYPENAME, DESCR) VALUES (3, 'OCE', 'Other Center Employee', 'Other Center Staff')

IF EXISTS (SELECT 1 FROM dbo.CMS_CUSTTYPE WHERE CTYPEID = 4)
    UPDATE dbo.CMS_CUSTTYPE SET CTYPECODE = 'VIS', CTYPENAME = 'Visitor', DESCR = 'Guest Visitor' WHERE CTYPEID = 4
ELSE
    INSERT INTO dbo.CMS_CUSTTYPE (CTYPEID, CTYPECODE, CTYPENAME, DESCR) VALUES (4, 'VIS', 'Visitor', 'Guest Visitor')

IF EXISTS (SELECT 1 FROM dbo.CMS_CUSTTYPE WHERE CTYPEID = 5)
    UPDATE dbo.CMS_CUSTTYPE SET CTYPECODE = 'OFF', CTYPENAME = 'Official Request', DESCR = 'Official meeting and event catering' WHERE CTYPEID = 5
ELSE
    INSERT INTO dbo.CMS_CUSTTYPE (CTYPEID, CTYPECODE, CTYPENAME, DESCR) VALUES (5, 'OFF', 'Official Request', 'Official meeting and event catering')

SET IDENTITY_INSERT dbo.CMS_CUSTTYPE OFF
GO

-- ============================================================
-- 4. BOOKING TYPES (dbo.CMS_BOOKTYPE)
-- ============================================================
SET IDENTITY_INSERT dbo.CMS_BOOKTYPE ON
GO

IF EXISTS (SELECT 1 FROM dbo.CMS_BOOKTYPE WHERE BOOKTYPEID = 1)
    UPDATE dbo.CMS_BOOKTYPE SET BOOKTYPECODE = 'PB', BOOKTYPENAME = 'Pre-Booking', STATUSID = 10 WHERE BOOKTYPEID = 1
ELSE
    INSERT INTO dbo.CMS_BOOKTYPE (BOOKTYPEID, BOOKTYPECODE, BOOKTYPENAME, STATUSID) VALUES (1, 'PB', 'Pre-Booking', 10)

IF EXISTS (SELECT 1 FROM dbo.CMS_BOOKTYPE WHERE BOOKTYPEID = 2)
    UPDATE dbo.CMS_BOOKTYPE SET BOOKTYPECODE = 'KS', BOOKTYPENAME = 'Kiosk Booking', STATUSID = 10 WHERE BOOKTYPEID = 2
ELSE
    INSERT INTO dbo.CMS_BOOKTYPE (BOOKTYPEID, BOOKTYPECODE, BOOKTYPENAME, STATUSID) VALUES (2, 'KS', 'Kiosk Booking', 10)

IF EXISTS (SELECT 1 FROM dbo.CMS_BOOKTYPE WHERE BOOKTYPEID = 3)
    UPDATE dbo.CMS_BOOKTYPE SET BOOKTYPECODE = 'WI', BOOKTYPENAME = 'Walk-in Booking', STATUSID = 10 WHERE BOOKTYPEID = 3
ELSE
    INSERT INTO dbo.CMS_BOOKTYPE (BOOKTYPEID, BOOKTYPECODE, BOOKTYPENAME, STATUSID) VALUES (3, 'WI', 'Walk-in Booking', 10)

SET IDENTITY_INSERT dbo.CMS_BOOKTYPE OFF
GO

-- ============================================================
-- 5. EMPLOYEE GRADE -> APPROVAL TIER MAP (dbo.CMS_LVLMAP)
-- ============================================================
IF OBJECT_ID('dbo.TMP_SEED_ONE_LVLMAP') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ONE_LVLMAP
GO

CREATE PROCEDURE dbo.TMP_SEED_ONE_LVLMAP
    @PEMPLEVEL VARCHAR(4),
    @PAPPRLVL  VARCHAR(10)
AS
BEGIN
    SET NOCOUNT ON
    IF EXISTS (SELECT 1 FROM dbo.CMS_LVLMAP WHERE EMPLEVEL = @PEMPLEVEL)
        UPDATE dbo.CMS_LVLMAP SET APPRLVL = @PAPPRLVL, ISACTIVE = 1 WHERE EMPLEVEL = @PEMPLEVEL
    ELSE
        INSERT INTO dbo.CMS_LVLMAP (EMPLEVEL, APPRLVL, ISACTIVE) VALUES (@PEMPLEVEL, @PAPPRLVL, 1)
END
GO

EXEC dbo.TMP_SEED_ONE_LVLMAP 'SB01', 'L1'
EXEC dbo.TMP_SEED_ONE_LVLMAP 'SC',   'L1'
EXEC dbo.TMP_SEED_ONE_LVLMAP 'SD',   'L1'
EXEC dbo.TMP_SEED_ONE_LVLMAP 'SE',   'L2'
EXEC dbo.TMP_SEED_ONE_LVLMAP 'SF',   'L2'
EXEC dbo.TMP_SEED_ONE_LVLMAP 'SG',   'L2'
GO

DROP PROCEDURE dbo.TMP_SEED_ONE_LVLMAP
GO

-- ============================================================
-- 6. AUTO-NUMBER SEQUENCES (dbo.CMS_AUTONOS)
-- ============================================================
IF OBJECT_ID('dbo.TMP_SEED_ONE_AUTONO') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ONE_AUTONO
GO

CREATE PROCEDURE dbo.TMP_SEED_ONE_AUTONO
    @PTBLNAME    VARCHAR(50),
    @PDATAITEM   VARCHAR(30),
    @PITEMLEN    INT,
    @PPREFIXCHAR VARCHAR(5)
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @VTODAY DATETIME
    SELECT @VTODAY = CONVERT(DATETIME, CONVERT(CHAR(8), GETDATE(), 112))

    IF NOT EXISTS (
        SELECT 1 FROM dbo.CMS_AUTONOS
        WHERE TBLNAME = @PTBLNAME AND DATAITEM = @PDATAITEM
    )
    BEGIN
        INSERT INTO dbo.CMS_AUTONOS (
            TBLNAME, DATAITEM, ITEMLEN, PREFIXCHAR, LASTNO, LASTGENDATE, STATUSID
        ) VALUES (
            @PTBLNAME, @PDATAITEM, @PITEMLEN, @PPREFIXCHAR, 0, @VTODAY, 10
        )
    END
END
GO

EXEC dbo.TMP_SEED_ONE_AUTONO 'CMS_DAYSLOT',    'SLOTNO',    15, 'SLT'
EXEC dbo.TMP_SEED_ONE_AUTONO 'CMS_DAYMENU',    'DMENUNO',   15, 'DMN'
EXEC dbo.TMP_SEED_ONE_AUTONO 'CMS_MENUITEM',   'MENUCODE',  15, 'ITM'
EXEC dbo.TMP_SEED_ONE_AUTONO 'CMS_VISITOR',    'VISITORNO', 15, 'VIS'
EXEC dbo.TMP_SEED_ONE_AUTONO 'CMS_WALLETTRAN', 'REFNO',     15, 'TXN'
GO

DROP PROCEDURE dbo.TMP_SEED_ONE_AUTONO
GO

-- ============================================================
-- 7. BOOTSTRAP SYSADM ACCOUNT (USERID = 1, LOGINID = 'admin')
-- Replace __SYSADM_BCRYPT_HASH__ before running.
-- Only inserts if USERID = 1 / LOGINID = 'admin' does not exist.
-- ============================================================
IF OBJECT_ID('dbo.TMP_SEED_SYSADM') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_SYSADM
GO

CREATE PROCEDURE dbo.TMP_SEED_SYSADM
    @PPWDHASH VARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @VADMIN_ID INT

    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_USER WHERE USERID = 1 OR LOGINID = 'admin')
    BEGIN
        IF @PPWDHASH IS NULL OR @PPWDHASH LIKE '__SYSADM%' OR CHAR_LENGTH(@PPWDHASH) < 20
        BEGIN
            RAISERROR 20002 'Replace __SYSADM_BCRYPT_HASH__ with a generated bcrypt hash before executing SEED_MIN_PROD.sql.'
            RETURN 1
        END

        SET IDENTITY_INSERT dbo.CMS_USER ON
        INSERT INTO dbo.CMS_USER (
            USERID, LOGINID, FULLNAME, EMAIL, MOBILENO, PWDHASH, AUTHPROV, MUSTCHANGEPWD, ISACTIVE
        ) VALUES (
            1, 'admin', 'System Administrator', NULL, NULL, @PPWDHASH, 'LOCAL', 0, 1
        )
        SET IDENTITY_INSERT dbo.CMS_USER OFF
    END

    SELECT @VADMIN_ID = USERID FROM dbo.CMS_USER WHERE LOGINID = 'admin'
    IF @VADMIN_ID IS NULL
        SELECT @VADMIN_ID = 1

    IF EXISTS (SELECT 1 FROM dbo.CMS_USER WHERE USERID = @VADMIN_ID)
       AND NOT EXISTS (SELECT 1 FROM dbo.CMS_USERROLE WHERE USERID = @VADMIN_ID AND ROLEID = 1)
    BEGIN
        INSERT INTO dbo.CMS_USERROLE (USERID, ROLEID, ISACTIVE)
        VALUES (@VADMIN_ID, 1, 1)
    END
END
GO

EXEC dbo.TMP_SEED_SYSADM '__SYSADM_BCRYPT_HASH__'
GO

DROP PROCEDURE dbo.TMP_SEED_SYSADM
GO

PRINT 'SEED_MIN_PROD completed successfully.'
GO
