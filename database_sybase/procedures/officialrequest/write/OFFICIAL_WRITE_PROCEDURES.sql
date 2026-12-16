/* ============================================================
   FILE    : OFFICIAL_WRITE_PROCEDURES.sql
   ENGINE  : SAP Sybase ASE 16.0 SP04+
   DOMAIN  : Official Catering & Meal Requests (Write Operations)
   PROCEDURES:
     1.  CMSOFFGENBOOKNO      — Daily sequential booking number generator
     2.  CMSOFFCREATESERVICE  — Create official catering service
     3.  CMSOFFUPDATESERVICE  — Update official service configuration
     4.  CMSOFFCREATECOMBO    — Create combo & mapped dishes
     5.  CMSOFFUPDATECOMBO    — Update combo details, pricing & items
     6.  CMSOFFDELETECOMBO    — Soft/Hard delete combo
     7.  CMSOFFUPSERTLEVELMAP — Map employee band to approval tier
     8.  CMSOFFCREATEBOOKING  — Employee submit official booking (Atomic)
     9.  CMSOFFPROCESSAPPROVER — Approver forward/approve/reject booking
     10. CMSOFFPROCESSMANAGER  — Canteen manager accept/confirm/reject booking
     11. CMSOFFRESUBMITBOOKING — Resubmit rejected official booking
     12. CMSOFFUPDATEFULFILLMENT — Kitchen fulfillment status transition
     13. CMSOFFUPDATEDISHPREP    — Daily kitchen dish batch cooking status
   ============================================================ */

USE CMS_DB
GO

/* ============================================================
   1. CMSOFFGENBOOKNO — Sequential Booking Number Generator
   Format: OBK-<CANTEENCODE>-<YYYYMMDD>-<0001>
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFGENBOOKNO') IS NOT NULL DROP PROCEDURE dbo.CMSOFFGENBOOKNO
GO
CREATE PROCEDURE dbo.CMSOFFGENBOOKNO
    @PCANTEENID INT,
    @PBOOKNO    VARCHAR(35) OUTPUT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCANTEENCODE VARCHAR(10)
    DECLARE @VTODAYDATE   DATETIME
    DECLARE @VDATESTR     VARCHAR(8)
    DECLARE @VPREFIX      VARCHAR(30)
    DECLARE @VLASTNO      INT
    DECLARE @VMAXSEQ      INT
    DECLARE @VNEXTSEQ     INT
    DECLARE @VPREFIXLEN   INT

    SELECT @VCANTEENCODE = COALESCE(CANTEENCODE, 'CAN')
    FROM dbo.CMS_CANTEEN
    WHERE CANTEENID = @PCANTEENID

    IF @VCANTEENCODE IS NULL
        SELECT @VCANTEENCODE = 'CAN'

    SELECT @VTODAYDATE = CONVERT(DATETIME, CONVERT(VARCHAR(10), GETDATE(), 111))
    SELECT @VDATESTR = CONVERT(VARCHAR(8), GETDATE(), 112)
    SELECT @VPREFIX = 'OBK-' + @VCANTEENCODE + '-' + @VDATESTR + '-'
    SELECT @VPREFIXLEN = DATALENGTH(@VPREFIX)

    -- Ensure counter record exists for (PCANTEENID, VTODAYDATE)
    IF NOT EXISTS (
        SELECT 1 FROM dbo.CMS_OFFBOOKCTR 
        WHERE CANTEENID = @PCANTEENID AND DATEDIFF(day, BOOKDATE, @VTODAYDATE) = 0
    )
    BEGIN
        INSERT INTO dbo.CMS_OFFBOOKCTR (CANTEENID, BOOKDATE, LASTNO)
        VALUES (@PCANTEENID, @VTODAYDATE, 0)
    END

    SELECT @VLASTNO = LASTNO
    FROM dbo.CMS_OFFBOOKCTR
    WHERE CANTEENID = @PCANTEENID AND DATEDIFF(day, BOOKDATE, @VTODAYDATE) = 0

    IF @VLASTNO IS NULL
        SELECT @VLASTNO = 0

    -- Max sequence check in CMS_OFFBOOK for safety
    SELECT @VMAXSEQ = COALESCE(MAX(CONVERT(INT, SUBSTRING(BOOKNO, @VPREFIXLEN + 1, 10))), 0)
    FROM dbo.CMS_OFFBOOK
    WHERE BOOKNO LIKE @VPREFIX + '%'

    IF @VLASTNO < @VMAXSEQ
        SELECT @VNEXTSEQ = @VMAXSEQ + 1
    ELSE
        SELECT @VNEXTSEQ = @VLASTNO + 1

    UPDATE dbo.CMS_OFFBOOKCTR
    SET LASTNO = @VNEXTSEQ
    WHERE CANTEENID = @PCANTEENID AND DATEDIFF(day, BOOKDATE, @VTODAYDATE) = 0

    SELECT @PBOOKNO = @VPREFIX + RIGHT('0000' + CONVERT(VARCHAR(10), @VNEXTSEQ), 4)

    RETURN 0
END
GO


/* ============================================================
   2. CMSOFFCREATESERVICE — Create Official Catering Service Header
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFCREATESERVICE') IS NOT NULL DROP PROCEDURE dbo.CMSOFFCREATESERVICE
GO
CREATE PROCEDURE dbo.CMSOFFCREATESERVICE
    @PCANTEENID   INT,
    @PSERVNAME    VARCHAR(100),
    @PDESCR       VARCHAR(500) = NULL,
    @PCUTOFFHOURS INT = NULL,
    @PREQAPPRLVL  VARCHAR(10) = NULL,
    @PCREATEDBY   INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCUTOFF  INT
    DECLARE @VAPPRLVL VARCHAR(10)
    DECLARE @VOFFSERVID INT

    SELECT @VCUTOFF = 24
    SELECT @VAPPRLVL = 'L1'

    IF @PCUTOFFHOURS IS NOT NULL AND @PCUTOFFHOURS > 0
        SELECT @VCUTOFF = @PCUTOFFHOURS

    IF @PREQAPPRLVL IS NOT NULL AND @PREQAPPRLVL IN ('L1', 'L2')
        SELECT @VAPPRLVL = @PREQAPPRLVL

    INSERT INTO dbo.CMS_OFFSERV (
        CANTEENID, SERVNAME, DESCR, CUTOFFHOURS, REQAPPRLVL, STATUSID, CREATEDBY
    ) VALUES (
        @PCANTEENID, @PSERVNAME, @PDESCR, @VCUTOFF, @VAPPRLVL, 10, @PCREATEDBY
    )

    SELECT @VOFFSERVID = @@IDENTITY

    SELECT @VOFFSERVID AS OFFSERVID

    RETURN 0
END
GO


/* ============================================================
   3. CMSOFFUPDATESERVICE — Update Service Header Configuration
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFUPDATESERVICE') IS NOT NULL DROP PROCEDURE dbo.CMSOFFUPDATESERVICE
GO
CREATE PROCEDURE dbo.CMSOFFUPDATESERVICE
    @POFFSERVID   INT,
    @PSERVNAME    VARCHAR(100) = NULL,
    @PDESCR       VARCHAR(500) = NULL,
    @PCUTOFFHOURS INT = NULL,
    @PREQAPPRLVL  VARCHAR(10) = NULL,
    @PSTATUSID    INT = NULL,
    @PUPDATEDBY   INT
AS
BEGIN
    SET NOCOUNT ON

    UPDATE dbo.CMS_OFFSERV
    SET SERVNAME    = COALESCE(@PSERVNAME, SERVNAME),
        DESCR       = COALESCE(@PDESCR, DESCR),
        CUTOFFHOURS = COALESCE(@PCUTOFFHOURS, CUTOFFHOURS),
        REQAPPRLVL  = COALESCE(@PREQAPPRLVL, REQAPPRLVL),
        STATUSID    = COALESCE(@PSTATUSID, STATUSID),
        UPDATEDBY   = @PUPDATEDBY,
        UPDATEDAT   = GETDATE()
    WHERE OFFSERVID = @POFFSERVID

    SELECT @POFFSERVID AS OFFSERVID

    RETURN 0
END
GO


/* ============================================================
   4. CMSOFFCREATECOMBO — Create Predefined Combo & Items
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFCREATECOMBO') IS NOT NULL DROP PROCEDURE dbo.CMSOFFCREATECOMBO
GO
CREATE PROCEDURE dbo.CMSOFFCREATECOMBO
    @POFFSERVID       INT,
    @PCOMBONAME       VARCHAR(100),
    @PDESCR           VARCHAR(255) = NULL,
    @PGROSSPRICE      DECIMAL(10,2) = NULL,
    @PHANDLINGCHARGE  DECIMAL(10,2) = NULL,
    @PCOMBOPRICE      DECIMAL(10,2) = NULL,
    @PITEMSJSON       VARCHAR(8000) = NULL,
    @PCREATEDBY       INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCOMBOID  INT
    DECLARE @VGROSS    DECIMAL(10,2)
    DECLARE @VHANDLING DECIMAL(10,2)
    DECLARE @VPRICE    DECIMAL(10,2)

    SELECT @VGROSS = COALESCE(@PGROSSPRICE, @PCOMBOPRICE, 0.00)
    SELECT @VHANDLING = COALESCE(@PHANDLINGCHARGE, 0.00)
    SELECT @VPRICE = @VGROSS + @VHANDLING

    BEGIN TRANSACTION

    INSERT INTO dbo.CMS_OFFCOMBO (
        OFFSERVID, COMBONAME, DESCR, GROSSPRICE, HANDLINGCHARGE, COMBOPRICE, STATUSID, CREATEDBY
    ) VALUES (
        @POFFSERVID, @PCOMBONAME, @PDESCR, @VGROSS, @VHANDLING, @VPRICE, 10, @PCREATEDBY
    )

    SELECT @VCOMBOID = @@IDENTITY

    -- Parse JSON/array items if provided
    IF @PITEMSJSON IS NOT NULL AND LTRIM(RTRIM(@PITEMSJSON)) <> '' AND @PITEMSJSON <> '[]'
    BEGIN
        DECLARE @SubStr VARCHAR(8000), @CurObj VARCHAR(8000)
        DECLARE @ObjStart INT, @ObjEnd INT
        DECLARE @PosId INT, @PosQty INT
        DECLARE @ItemId INT, @Qty INT
        DECLARE @IdStr VARCHAR(20), @QtyStr VARCHAR(20)

        SELECT @SubStr = @PITEMSJSON
        WHILE CHARINDEX('{', @SubStr) > 0
        BEGIN
            SELECT @ObjStart = CHARINDEX('{', @SubStr)
            SELECT @ObjEnd = CHARINDEX('}', @SubStr, @ObjStart)
            IF @ObjEnd = 0 BREAK
            SELECT @CurObj = SUBSTRING(@SubStr, @ObjStart, @ObjEnd - @ObjStart + 1)

            SELECT @ItemId = NULL, @Qty = 1
            IF CHARINDEX('MENUITEMID', UPPER(@CurObj)) > 0
            BEGIN
                SELECT @PosId = CHARINDEX('MENUITEMID', UPPER(@CurObj)) + 10
                WHILE SUBSTRING(@CurObj, @PosId, 1) IN ('"', ':', ' ')
                    SELECT @PosId = @PosId + 1

                SELECT @IdStr = ''
                WHILE SUBSTRING(@CurObj, @PosId, 1) >= '0' AND SUBSTRING(@CurObj, @PosId, 1) <= '9'
                BEGIN
                    SELECT @IdStr = @IdStr + SUBSTRING(@CurObj, @PosId, 1)
                    SELECT @PosId = @PosId + 1
                END
                IF @IdStr <> ''
                    SELECT @ItemId = CONVERT(INT, @IdStr)
            END

            IF CHARINDEX('QTY', UPPER(@CurObj)) > 0
            BEGIN
                SELECT @PosQty = CHARINDEX('QTY', UPPER(@CurObj)) + 3
                WHILE SUBSTRING(@CurObj, @PosQty, 1) IN ('"', ':', ' ')
                    SELECT @PosQty = @PosQty + 1

                SELECT @QtyStr = ''
                WHILE SUBSTRING(@CurObj, @PosQty, 1) >= '0' AND SUBSTRING(@CurObj, @PosQty, 1) <= '9'
                BEGIN
                    SELECT @QtyStr = @QtyStr + SUBSTRING(@CurObj, @PosQty, 1)
                    SELECT @PosQty = @PosQty + 1
                END
                IF @QtyStr <> ''
                    SELECT @Qty = CONVERT(INT, @QtyStr)
            END

            IF @ItemId IS NOT NULL AND @ItemId > 0
            BEGIN
                INSERT INTO dbo.CMS_OFFCOMBDT (OFFCOMBOID, MENUITEMID, QTY)
                VALUES (@VCOMBOID, @ItemId, @Qty)
            END

            SELECT @SubStr = SUBSTRING(@SubStr, @ObjEnd + 1, DATALENGTH(@SubStr))
        END
    END

    COMMIT TRANSACTION

    SELECT @VCOMBOID AS OFFCOMBOID

    RETURN 0
END
GO


/* ============================================================
   5. CMSOFFUPDATECOMBO — Update Combo Pricing & Dish Items
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFUPDATECOMBO') IS NOT NULL DROP PROCEDURE dbo.CMSOFFUPDATECOMBO
GO
CREATE PROCEDURE dbo.CMSOFFUPDATECOMBO
    @POFFCOMBOID      INT,
    @PCOMBONAME       VARCHAR(100) = NULL,
    @PDESCR           VARCHAR(255) = NULL,
    @PGROSSPRICE      DECIMAL(10,2) = NULL,
    @PHANDLINGCHARGE  DECIMAL(10,2) = NULL,
    @PCOMBOPRICE      DECIMAL(10,2) = NULL,
    @PSTATUSID        INT = NULL,
    @PITEMSJSON       VARCHAR(8000) = NULL,
    @PUPDATEDBY       INT
AS
BEGIN
    SET NOCOUNT ON

    BEGIN TRANSACTION

    UPDATE dbo.CMS_OFFCOMBO
    SET COMBONAME      = COALESCE(@PCOMBONAME, COMBONAME),
        DESCR          = COALESCE(@PDESCR, DESCR),
        GROSSPRICE     = COALESCE(@PGROSSPRICE, GROSSPRICE),
        HANDLINGCHARGE = COALESCE(@PHANDLINGCHARGE, HANDLINGCHARGE),
        COMBOPRICE     = COALESCE(@PGROSSPRICE, GROSSPRICE) + COALESCE(@PHANDLINGCHARGE, HANDLINGCHARGE),
        STATUSID       = COALESCE(@PSTATUSID, STATUSID),
        UPDATEDBY      = @PUPDATEDBY,
        UPDATEDAT      = GETDATE()
    WHERE OFFCOMBOID   = @POFFCOMBOID

    IF @PITEMSJSON IS NOT NULL
    BEGIN
        DELETE FROM dbo.CMS_OFFCOMBDT WHERE OFFCOMBOID = @POFFCOMBOID

        IF LTRIM(RTRIM(@PITEMSJSON)) <> '' AND @PITEMSJSON <> '[]'
        BEGIN
            DECLARE @SubStr VARCHAR(8000), @CurObj VARCHAR(8000)
            DECLARE @ObjStart INT, @ObjEnd INT
            DECLARE @PosId INT, @PosQty INT
            DECLARE @ItemId INT, @Qty INT
            DECLARE @IdStr VARCHAR(20), @QtyStr VARCHAR(20)

            SELECT @SubStr = @PITEMSJSON
            WHILE CHARINDEX('{', @SubStr) > 0
            BEGIN
                SELECT @ObjStart = CHARINDEX('{', @SubStr)
                SELECT @ObjEnd = CHARINDEX('}', @SubStr, @ObjStart)
                IF @ObjEnd = 0 BREAK
                SELECT @CurObj = SUBSTRING(@SubStr, @ObjStart, @ObjEnd - @ObjStart + 1)

                SELECT @ItemId = NULL, @Qty = 1
                IF CHARINDEX('MENUITEMID', UPPER(@CurObj)) > 0
                BEGIN
                    SELECT @PosId = CHARINDEX('MENUITEMID', UPPER(@CurObj)) + 10
                    WHILE SUBSTRING(@CurObj, @PosId, 1) IN ('"', ':', ' ')
                        SELECT @PosId = @PosId + 1

                    SELECT @IdStr = ''
                    WHILE SUBSTRING(@CurObj, @PosId, 1) >= '0' AND SUBSTRING(@CurObj, @PosId, 1) <= '9'
                    BEGIN
                        SELECT @IdStr = @IdStr + SUBSTRING(@CurObj, @PosId, 1)
                        SELECT @PosId = @PosId + 1
                    END
                    IF @IdStr <> ''
                        SELECT @ItemId = CONVERT(INT, @IdStr)
                END

                IF CHARINDEX('QTY', UPPER(@CurObj)) > 0
                BEGIN
                    SELECT @PosQty = CHARINDEX('QTY', UPPER(@CurObj)) + 3
                    WHILE SUBSTRING(@CurObj, @PosQty, 1) IN ('"', ':', ' ')
                        SELECT @PosQty = @PosQty + 1

                    SELECT @QtyStr = ''
                    WHILE SUBSTRING(@CurObj, @PosQty, 1) >= '0' AND SUBSTRING(@CurObj, @PosQty, 1) <= '9'
                    BEGIN
                        SELECT @QtyStr = @QtyStr + SUBSTRING(@CurObj, @PosQty, 1)
                        SELECT @PosQty = @PosQty + 1
                    END
                    IF @QtyStr <> ''
                        SELECT @Qty = CONVERT(INT, @QtyStr)
                END

                IF @ItemId IS NOT NULL AND @ItemId > 0
                BEGIN
                    INSERT INTO dbo.CMS_OFFCOMBDT (OFFCOMBOID, MENUITEMID, QTY)
                    VALUES (@POFFCOMBOID, @ItemId, @Qty)
                END

                SELECT @SubStr = SUBSTRING(@SubStr, @ObjEnd + 1, DATALENGTH(@SubStr))
            END
        END
    END

    COMMIT TRANSACTION

    SELECT @POFFCOMBOID AS OFFCOMBOID

    RETURN 0
END
GO


/* ============================================================
   6. CMSOFFDELETECOMBO — Soft/Hard Delete Combo
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFDELETECOMBO') IS NOT NULL DROP PROCEDURE dbo.CMSOFFDELETECOMBO
GO
CREATE PROCEDURE dbo.CMSOFFDELETECOMBO
    @POFFCOMBOID INT,
    @PUSERID     INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCOUNT INT
    SELECT @VCOUNT = 0

    BEGIN TRANSACTION

    SELECT @VCOUNT = COUNT(*)
    FROM dbo.CMS_OFFBOOK
    WHERE OFFCOMBOID = @POFFCOMBOID

    IF @VCOUNT > 0
    BEGIN
        UPDATE dbo.CMS_OFFCOMBO
        SET STATUSID = 11, -- DISABLED
            UPDATEDBY = @PUSERID,
            UPDATEDAT = GETDATE()
        WHERE OFFCOMBOID = @POFFCOMBOID
    END
    ELSE
    BEGIN
        DELETE FROM dbo.CMS_OFFCOMBDT WHERE OFFCOMBOID = @POFFCOMBOID
        DELETE FROM dbo.CMS_OFFCOMBO WHERE OFFCOMBOID = @POFFCOMBOID
    END

    COMMIT TRANSACTION

    SELECT 1 AS SUCCESS

    RETURN 0
END
GO


/* ============================================================
   7. CMSOFFUPSERTLEVELMAP — Map Employee Band to Approver Tier
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFUPSERTLEVELMAP') IS NOT NULL DROP PROCEDURE dbo.CMSOFFUPSERTLEVELMAP
GO
CREATE PROCEDURE dbo.CMSOFFUPSERTLEVELMAP
    @PEMPLEVEL VARCHAR(4),
    @PAPPRLVL  VARCHAR(10),
    @PISACTIVE INT = 1,
    @PUSERID   INT
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @VEMPLEVEL VARCHAR(4)
    SELECT @VEMPLEVEL = LTRIM(RTRIM(@PEMPLEVEL))

    IF @VEMPLEVEL IS NULL OR @VEMPLEVEL = ''
    BEGIN
        RAISERROR 20109 'Employee grade level is required'
        RETURN 1
    END

    IF EXISTS (SELECT 1 FROM dbo.CMS_LVLMAP WHERE EMPLEVEL = @VEMPLEVEL)
    BEGIN
        UPDATE dbo.CMS_LVLMAP
        SET APPRLVL   = @PAPPRLVL,
            ISACTIVE  = COALESCE(@PISACTIVE, 1),
            UPDATEDBY = @PUSERID,
            UPDATEDAT = GETDATE()
        WHERE EMPLEVEL = @VEMPLEVEL
    END
    ELSE
    BEGIN
        INSERT INTO dbo.CMS_LVLMAP (EMPLEVEL, APPRLVL, ISACTIVE, CREATEDBY, UPDATEDBY)
        VALUES (@VEMPLEVEL, @PAPPRLVL, COALESCE(@PISACTIVE, 1), @PUSERID, @PUSERID)
    END

    SELECT @VEMPLEVEL AS EMPLEVEL

    RETURN 0
END
GO


/* ============================================================
   8. CMSOFFCREATEBOOKING — Employee Submit Official Booking
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFCREATEBOOKING') IS NOT NULL DROP PROCEDURE dbo.CMSOFFCREATEBOOKING
GO
CREATE PROCEDURE dbo.CMSOFFCREATEBOOKING
    @PCANTEENID      INT,
    @POFFSERVID      INT,
    @POFFCOMBOID     INT,
    @PCUSTOMERID     INT,
    @PBOOKEDBY       INT,
    @PPURPOSE        VARCHAR(255),
    @PVENUE          VARCHAR(255),
    @PEVENTDATETIME  DATETIME,
    @PQUANTITY       INT,
    @PNOOFPEOPLE     INT,
    @PAPPRLVL        VARCHAR(10) = NULL,
    @PAPPROVERID     INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VBOOKNO         VARCHAR(35)
    DECLARE @VOFFBOOKID      INT
    DECLARE @VCUTOFFHOURS    INT
    DECLARE @VREQAPPRLVL     VARCHAR(10)
    DECLARE @VAPPRLVL        VARCHAR(10)
    DECLARE @VCOMBONAME      VARCHAR(100)
    DECLARE @VGROSSPRICE     DECIMAL(10,2)
    DECLARE @VHANDLINGCHARGE DECIMAL(10,2)
    DECLARE @VCOMBOPRICE     DECIMAL(10,2)
    DECLARE @VCOMBOSTATUS    INT
    DECLARE @VGROSSUNIT      DECIMAL(10,2)
    DECLARE @VTOTALAMOUNT    DECIMAL(12,2)
    DECLARE @VLEADHOURS      DECIMAL(10,2)
    DECLARE @VREQCTYPECODE   VARCHAR(20)
    DECLARE @VREQLEVEL       VARCHAR(4)
    DECLARE @VREQAPPRTIER    VARCHAR(10)

    -- Basic input validation
    IF @PQUANTITY IS NULL OR @PQUANTITY < 1
    BEGIN
        RAISERROR 20110 'Quantity must be at least 1'
        RETURN 1
    END
    IF @PNOOFPEOPLE IS NULL OR @PNOOFPEOPLE < 1
    BEGIN
        RAISERROR 20111 'Number of people must be at least 1'
        RETURN 1
    END
    IF @PPURPOSE IS NULL OR LTRIM(RTRIM(@PPURPOSE)) = ''
    BEGIN
        RAISERROR 20112 'Purpose of meeting is required'
        RETURN 1
    END
    IF @PVENUE IS NULL OR LTRIM(RTRIM(@PVENUE)) = ''
    BEGIN
        RAISERROR 20113 'Venue of event is required'
        RETURN 1
    END

    -- Requester eligibility: permanent employees only with active grade mapping
    SELECT @VREQCTYPECODE = ct.CTYPECODE,
           @VREQLEVEL     = pe.EMPLEVEL,
           @VREQAPPRTIER  = lm.APPRLVL
    FROM dbo.CMS_CUSTOMER c
    JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = c.CTYPEID
    LEFT JOIN dbo.CMS_PERMEMP pe ON pe.CUSTOMERID = c.CUSTOMERID
    LEFT JOIN dbo.CMS_LVLMAP  lm ON lm.EMPLEVEL = pe.EMPLEVEL AND lm.ISACTIVE = 1
    WHERE c.CUSTOMERID = @PCUSTOMERID AND c.STATUSID = 10

    IF @VREQCTYPECODE IS NULL OR @VREQCTYPECODE NOT IN ('PRM', 'PERMEMP', 'PERMANENT')
    BEGIN
        RAISERROR 20119 'Only active permanent employees can submit official requests'
        RETURN 1
    END
    IF @VREQLEVEL IS NULL OR @VREQAPPRTIER IS NULL
    BEGIN
        RAISERROR 20120 'Requester employee grade is not mapped to an active level rule'
        RETURN 1
    END

    -- Service validation
    SELECT @VCUTOFFHOURS = CUTOFFHOURS, @VREQAPPRLVL = REQAPPRLVL
    FROM dbo.CMS_OFFSERV
    WHERE OFFSERVID = @POFFSERVID AND CANTEENID = @PCANTEENID AND STATUSID = 10

    IF @VCUTOFFHOURS IS NULL
    BEGIN
        RAISERROR 20114 'The requested Official Service is not active or does not exist'
        RETURN 1
    END

    -- Verify approver eligibility (PRM + mapped active level) against service required level
    SELECT @VAPPRLVL = lm.APPRLVL
    FROM dbo.CMS_USER u
    JOIN dbo.CMS_CUSTOMER c  ON c.USERID = u.USERID
    JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = c.CTYPEID
    JOIN dbo.CMS_PERMEMP pe  ON pe.CUSTOMERID = c.CUSTOMERID
    JOIN dbo.CMS_LVLMAP lm   ON lm.EMPLEVEL = pe.EMPLEVEL AND lm.ISACTIVE = 1
    WHERE u.USERID = @PAPPROVERID AND u.ISACTIVE = 1 AND c.STATUSID = 10
      AND ct.CTYPECODE IN ('PRM', 'PERMEMP', 'PERMANENT')

    IF @VAPPRLVL IS NULL
    BEGIN
        RAISERROR 20115 'Selected approver is not mapped to an active approval level'
        RETURN 1
    END

    IF @VREQAPPRLVL = 'L2' AND @VAPPRLVL <> 'L2'
    BEGIN
        RAISERROR 20116 'This service requires Level 2 approval. You must select a Level 2 approver.'
        RETURN 1
    END

    -- Cutoff validation
    SELECT @VLEADHOURS = DATEDIFF(minute, GETDATE(), @PEVENTDATETIME) / 60.0
    IF @VLEADHOURS < @VCUTOFFHOURS
    BEGIN
        RAISERROR 20117 'Booking cutoff violation: The service notice time prior to event has expired.'
        RETURN 1
    END

    -- Validate combo and price calculation
    SELECT 
        @VCOMBONAME      = COMBONAME,
        @VGROSSPRICE     = GROSSPRICE,
        @VHANDLINGCHARGE = HANDLINGCHARGE,
        @VCOMBOPRICE     = COMBOPRICE,
        @VCOMBOSTATUS    = STATUSID
    FROM dbo.CMS_OFFCOMBO
    WHERE OFFCOMBOID = @POFFCOMBOID AND OFFSERVID = @POFFSERVID

    IF @VCOMBONAME IS NULL OR @VCOMBOSTATUS <> 10
    BEGIN
        RAISERROR 20118 'The selected combo is not active or does not belong to this service'
        RETURN 1
    END

    SELECT @VGROSSUNIT = COALESCE(@VGROSSPRICE, @VCOMBOPRICE, 0.00)
    SELECT @VHANDLINGCHARGE = COALESCE(@VHANDLINGCHARGE, 0.00)
    SELECT @VTOTALAMOUNT = ROUND((@PQUANTITY * @VGROSSUNIT) + @VHANDLINGCHARGE, 2)

    BEGIN TRANSACTION

    -- Generate sequential booking number
    EXEC dbo.CMSOFFGENBOOKNO @PCANTEENID, @VBOOKNO OUTPUT

    INSERT INTO dbo.CMS_OFFBOOK (
        BOOKNO, CANTEENID, OFFSERVID, OFFCOMBOID, CUSTOMERID, BOOKEDBY,
        PURPOSE, VENUE, EVENTDATETIME, QUANTITY, NOOFPEOPLE,
        UNITPRICE, HANDLINGCHARGE, TOTALAMOUNT, APPRLVL, APPROVERID, STATUSID, CREATEDBY
    ) VALUES (
        @VBOOKNO, @PCANTEENID, @POFFSERVID, @POFFCOMBOID, @PCUSTOMERID, @PBOOKEDBY,
        @PPURPOSE, @PVENUE, @PEVENTDATETIME, @PQUANTITY, @PNOOFPEOPLE,
        @VGROSSUNIT, @VHANDLINGCHARGE, @VTOTALAMOUNT, COALESCE(@PAPPRLVL, @VAPPRLVL), @PAPPROVERID, 35, @PBOOKEDBY
    )

    SELECT @VOFFBOOKID = @@IDENTITY

    -- Record initial submission audit
    INSERT INTO dbo.CMS_OFFAPPR (OFFBOOKID, ACTIONBY, ACTIONROLE, ACTIONCODE, REJREASON)
    VALUES (@VOFFBOOKID, @PBOOKEDBY, 'EMPLOYEE', 'SUBMITTED', NULL)

    COMMIT TRANSACTION

    SELECT 
        @VOFFBOOKID AS OFFBOOKID,
        @VBOOKNO AS BOOKNO,
        'Submitted' AS STATUS,
        @VGROSSUNIT AS UNITPRICE,
        @VHANDLINGCHARGE AS HANDLINGCHARGE,
        @VTOTALAMOUNT AS TOTALAMOUNT

    RETURN 0
END
GO


/* ============================================================
   9. CMSOFFPROCESSAPPROVER — Approver Action (Forward / Reject)
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFPROCESSAPPROVER') IS NOT NULL DROP PROCEDURE dbo.CMSOFFPROCESSAPPROVER
GO
CREATE PROCEDURE dbo.CMSOFFPROCESSAPPROVER
    @PBOOKINGID        INT,
    @PACTION           VARCHAR(20),
    @PREJREASON        VARCHAR(500) = NULL,
    @PAPPROVERUSERID   INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCURRSTATUS  INT
    DECLARE @VNEXTSTATUS  INT
    DECLARE @VACTIONLABEL VARCHAR(20)

    BEGIN TRANSACTION

    SELECT @VCURRSTATUS = STATUSID
    FROM dbo.CMS_OFFBOOK
    WHERE OFFBOOKID = @PBOOKINGID

    IF @VCURRSTATUS IS NULL
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20120 'Official Booking not found'
        RETURN 1
    END

    IF @VCURRSTATUS <> 35 -- Not SUBMITTED
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20121 'This booking is not in a pending approver state'
        RETURN 1
    END

    IF UPPER(@PACTION) IN ('FORWARD', 'APPROVE')
    BEGIN
        SELECT @VNEXTSTATUS = 36 -- PENDING_MANAGER
        IF UPPER(@PACTION) = 'APPROVE'
            SELECT @VACTIONLABEL = 'APPROVED'
        ELSE
            SELECT @VACTIONLABEL = 'FORWARDED'
    END
    ELSE IF UPPER(@PACTION) = 'REJECT'
    BEGIN
        SELECT @VNEXTSTATUS = 38 -- REJECTED
        SELECT @VACTIONLABEL = 'REJECTED'
    END
    ELSE
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20122 'Invalid approver action. Expected APPROVE, FORWARD, or REJECT'
        RETURN 1
    END

    UPDATE dbo.CMS_OFFBOOK
    SET STATUSID = @VNEXTSTATUS,
        UPDATEDBY = @PAPPROVERUSERID,
        UPDATEDAT = GETDATE()
    WHERE OFFBOOKID = @PBOOKINGID

    INSERT INTO dbo.CMS_OFFAPPR (OFFBOOKID, ACTIONBY, ACTIONROLE, ACTIONCODE, REJREASON)
    VALUES (@PBOOKINGID, @PAPPROVERUSERID, 'APPROVER', @VACTIONLABEL, @PREJREASON)

    COMMIT TRANSACTION

    SELECT 
        @PBOOKINGID AS OFFBOOKID,
        @VACTIONLABEL AS ACTIONCODE,
        @VACTIONLABEL AS ACTION,
        @VNEXTSTATUS AS STATUSID

    RETURN 0
END
GO


/* ============================================================
   10. CMSOFFPROCESSMANAGER — Canteen Manager Action (Accept / Reject)
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFPROCESSMANAGER') IS NOT NULL DROP PROCEDURE dbo.CMSOFFPROCESSMANAGER
GO
CREATE PROCEDURE dbo.CMSOFFPROCESSMANAGER
    @PBOOKINGID      INT,
    @PACTION         VARCHAR(20),
    @PREJREASON      VARCHAR(500) = NULL,
    @PMANAGERUSERID  INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCANTEENID   INT
    DECLARE @VCURRSTATUS  INT
    DECLARE @VNEXTSTATUS  INT
    DECLARE @VACTIONLABEL VARCHAR(20)

    BEGIN TRANSACTION

    SELECT @VCANTEENID = CANTEENID, @VCURRSTATUS = STATUSID
    FROM dbo.CMS_OFFBOOK
    WHERE OFFBOOKID = @PBOOKINGID

    IF @VCANTEENID IS NULL
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20123 'Official Booking not found'
        RETURN 1
    END

    IF @VCURRSTATUS <> 36 -- Not PENDING_MANAGER
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20124 'This booking is not awaiting Canteen Manager confirmation'
        RETURN 1
    END

    IF UPPER(@PACTION) IN ('ACCEPT', 'CONFIRM')
    BEGIN
        SELECT @VNEXTSTATUS = 37 -- CONFIRMED
        SELECT @VACTIONLABEL = 'CONFIRMED'
    END
    ELSE IF UPPER(@PACTION) = 'REJECT'
    BEGIN
        SELECT @VNEXTSTATUS = 38 -- REJECTED
        SELECT @VACTIONLABEL = 'REJECTED'
    END
    ELSE
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20125 'Invalid manager action. Expected ACCEPT, CONFIRM, or REJECT'
        RETURN 1
    END

    UPDATE dbo.CMS_OFFBOOK
    SET STATUSID = @VNEXTSTATUS,
        UPDATEDBY = @PMANAGERUSERID,
        UPDATEDAT = GETDATE()
    WHERE OFFBOOKID = @PBOOKINGID

    INSERT INTO dbo.CMS_OFFAPPR (OFFBOOKID, ACTIONBY, ACTIONROLE, ACTIONCODE, REJREASON)
    VALUES (@PBOOKINGID, @PMANAGERUSERID, 'CANTEEN_MANAGER', @VACTIONLABEL, @PREJREASON)

    COMMIT TRANSACTION

    SELECT 
        @PBOOKINGID AS OFFBOOKID,
        @VACTIONLABEL AS ACTIONCODE,
        @VACTIONLABEL AS ACTION,
        @VNEXTSTATUS AS STATUSID

    RETURN 0
END
GO


/* ============================================================
   11. CMSOFFRESUBMITBOOKING — Resubmit Rejected Official Booking
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFRESUBMITBOOKING') IS NOT NULL DROP PROCEDURE dbo.CMSOFFRESUBMITBOOKING
GO
CREATE PROCEDURE dbo.CMSOFFRESUBMITBOOKING
    @PBOOKINGID      INT,
    @POFFCOMBOID     INT = NULL,
    @PPURPOSE        VARCHAR(255) = NULL,
    @PVENUE          VARCHAR(255) = NULL,
    @PEVENTDATETIME  DATETIME = NULL,
    @PQUANTITY       INT = NULL,
    @PNOOFPEOPLE     INT = NULL,
    @PAPPROVERID     INT = NULL,
    @PUSERID         INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCURRSTATUS    INT
    DECLARE @VCANTEENID     INT
    DECLARE @VOFFSERVID     INT
    DECLARE @VCUTOFFHOURS   INT
    DECLARE @VREQAPPRLVL    VARCHAR(10)
    DECLARE @VAPPRLVL       VARCHAR(10)
    DECLARE @VTGTCOMBO      INT
    DECLARE @VTGTEVENTTIME  DATETIME
    DECLARE @VTGTQTY        INT
    DECLARE @VTGTAPPROVER   INT
    DECLARE @VGROSSPRICE    DECIMAL(10,2)
    DECLARE @VHANDLING      DECIMAL(10,2)
    DECLARE @VCOMBOPRICE    DECIMAL(10,2)
    DECLARE @VGROSSUNIT     DECIMAL(10,2)
    DECLARE @VTOTALAMOUNT   DECIMAL(12,2)
    DECLARE @VLEADHOURS     DECIMAL(10,2)

    BEGIN TRANSACTION

    SELECT 
        @VCANTEENID    = CANTEENID,
        @VOFFSERVID    = OFFSERVID,
        @VTGTCOMBO     = OFFCOMBOID,
        @VTGTEVENTTIME = EVENTDATETIME,
        @VTGTQTY       = QUANTITY,
        @VTGTAPPROVER  = APPROVERID,
        @VCURRSTATUS   = STATUSID
    FROM dbo.CMS_OFFBOOK
    WHERE OFFBOOKID = @PBOOKINGID

    IF @VCURRSTATUS IS NULL
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20126 'Official Booking not found'
        RETURN 1
    END

    IF @VCURRSTATUS <> 38 -- Not REJECTED
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20127 'Only rejected bookings can be resubmitted'
        RETURN 1
    END

    SELECT @VTGTCOMBO     = COALESCE(@POFFCOMBOID, @VTGTCOMBO)
    SELECT @VTGTEVENTTIME = COALESCE(@PEVENTDATETIME, @VTGTEVENTTIME)
    SELECT @VTGTQTY       = COALESCE(@PQUANTITY, @VTGTQTY)
    SELECT @VTGTAPPROVER  = COALESCE(@PAPPROVERID, @VTGTAPPROVER)

    -- Service validation
    SELECT @VCUTOFFHOURS = CUTOFFHOURS, @VREQAPPRLVL = REQAPPRLVL
    FROM dbo.CMS_OFFSERV
    WHERE OFFSERVID = @VOFFSERVID AND STATUSID = 10

    -- Requester eligibility check (PRM + active grade mapping)
    IF NOT EXISTS (
        SELECT 1
        FROM dbo.CMS_OFFBOOK ob
        JOIN dbo.CMS_CUSTOMER c  ON c.CUSTOMERID = ob.CUSTOMERID AND c.STATUSID = 10
        JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = c.CTYPEID AND ct.CTYPECODE IN ('PRM', 'PERMEMP', 'PERMANENT')
        JOIN dbo.CMS_PERMEMP pe  ON pe.CUSTOMERID = c.CUSTOMERID
        JOIN dbo.CMS_LVLMAP lm   ON lm.EMPLEVEL = pe.EMPLEVEL AND lm.ISACTIVE = 1
        WHERE ob.OFFBOOKID = @PBOOKINGID
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20130 'Requester must be an active permanent employee with a mapped grade level'
        RETURN 1
    END

    -- Approver tier validation
    SELECT @VAPPRLVL = lm.APPRLVL
    FROM dbo.CMS_USER u
    JOIN dbo.CMS_CUSTOMER c  ON c.USERID = u.USERID
    JOIN dbo.CMS_CUSTTYPE ct ON ct.CTYPEID = c.CTYPEID
    JOIN dbo.CMS_PERMEMP pe  ON pe.CUSTOMERID = c.CUSTOMERID
    JOIN dbo.CMS_LVLMAP lm   ON lm.EMPLEVEL = pe.EMPLEVEL AND lm.ISACTIVE = 1
    WHERE u.USERID = @VTGTAPPROVER AND u.ISACTIVE = 1 AND c.STATUSID = 10
      AND ct.CTYPECODE IN ('PRM', 'PERMEMP', 'PERMANENT')

    IF @VAPPRLVL IS NULL
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20128 'Selected approver is not mapped to an active approval level'
        RETURN 1
    END

    IF @VREQAPPRLVL = 'L2' AND @VAPPRLVL <> 'L2'
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20129 'This service requires Level 2 approval. You must select a Level 2 approver.'
        RETURN 1
    END

    -- Cutoff validation
    SELECT @VLEADHOURS = DATEDIFF(minute, GETDATE(), @VTGTEVENTTIME) / 60.0
    IF @VLEADHOURS < @VCUTOFFHOURS
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20130 'Booking cutoff violation: The service notice time prior to event has expired.'
        RETURN 1
    END

    -- Price recalculation
    SELECT 
        @VGROSSPRICE = GROSSPRICE,
        @VHANDLING   = HANDLINGCHARGE,
        @VCOMBOPRICE = COMBOPRICE
    FROM dbo.CMS_OFFCOMBO
    WHERE OFFCOMBOID = @VTGTCOMBO

    SELECT @VGROSSUNIT = COALESCE(@VGROSSPRICE, @VCOMBOPRICE, 0.00)
    SELECT @VHANDLING = COALESCE(@VHANDLING, 0.00)
    SELECT @VTOTALAMOUNT = ROUND((@VTGTQTY * @VGROSSUNIT) + @VHANDLING, 2)

    UPDATE dbo.CMS_OFFBOOK
    SET OFFCOMBOID     = @VTGTCOMBO,
        PURPOSE        = COALESCE(@PPURPOSE, PURPOSE),
        VENUE          = COALESCE(@PVENUE, VENUE),
        EVENTDATETIME  = @VTGTEVENTTIME,
        QUANTITY       = @VTGTQTY,
        NOOFPEOPLE     = COALESCE(@PNOOFPEOPLE, NOOFPEOPLE),
        UNITPRICE      = @VGROSSUNIT,
        HANDLINGCHARGE = @VHANDLING,
        TOTALAMOUNT    = @VTOTALAMOUNT,
        APPRLVL        = @VAPPRLVL,
        APPROVERID     = @VTGTAPPROVER,
        STATUSID       = 35, -- SUBMITTED
        UPDATEDBY      = @PUSERID,
        UPDATEDAT      = GETDATE()
    WHERE OFFBOOKID    = @PBOOKINGID

    INSERT INTO dbo.CMS_OFFAPPR (OFFBOOKID, ACTIONBY, ACTIONROLE, ACTIONCODE, REJREASON)
    VALUES (@PBOOKINGID, @PUSERID, 'EMPLOYEE', 'RESUBMITTED', 'Request modified and resubmitted')

    COMMIT TRANSACTION

    SELECT 
        @PBOOKINGID AS OFFBOOKID,
        35 AS STATUSID,
        'Submitted' AS STATUS,
        @VGROSSUNIT AS UNITPRICE,
        @VHANDLING AS HANDLINGCHARGE,
        @VTOTALAMOUNT AS TOTALAMOUNT

    RETURN 0
END
GO


/* ============================================================
   12. CMSOFFUPDATEFULFILLMENT — Kitchen Fulfillment Status Transition
   Supports transitions between:
     - 37: CNF (Confirmed / Kitchen Prep Active)
     - 61: RDY (Ready for Dispatch)
     - 62: DISP (Dispatched / In Transit)
     - 63: DELV (Delivered / Fulfilled)
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFUPDATEFULFILLMENT') IS NOT NULL DROP PROCEDURE dbo.CMSOFFUPDATEFULFILLMENT
GO
CREATE PROCEDURE dbo.CMSOFFUPDATEFULFILLMENT
    @PBOOKINGID INT,
    @PNEWSTATUS VARCHAR(20),
    @PUSERID    INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VCURRSTATUS  INT
    DECLARE @VNEXTSTATUS  INT
    DECLARE @VACTIONLABEL VARCHAR(20)
    DECLARE @VUPPERSTATUS VARCHAR(20)
    DECLARE @VERR         INT

    IF @PBOOKINGID IS NULL OR @PNEWSTATUS IS NULL OR @PUSERID IS NULL
    BEGIN
        RAISERROR 20131 'Booking ID, new status, and user ID are required'
        RETURN 1
    END

    SELECT @VUPPERSTATUS = UPPER(LTRIM(RTRIM(@PNEWSTATUS)))

    IF @VUPPERSTATUS IN ('PACKING', 'CONFIRMED', 'CNF')
    BEGIN
        SELECT @VNEXTSTATUS = 37
        SELECT @VACTIONLABEL = 'CONFIRMED'
    END
    ELSE IF @VUPPERSTATUS IN ('READY', 'RDY')
    BEGIN
        SELECT @VNEXTSTATUS = 61
        SELECT @VACTIONLABEL = 'READY'
    END
    ELSE IF @VUPPERSTATUS IN ('DISPATCHED', 'DISP')
    BEGIN
        SELECT @VNEXTSTATUS = 62
        SELECT @VACTIONLABEL = 'DISPATCHED'
    END
    ELSE IF @VUPPERSTATUS IN ('DELIVERED', 'DELV')
    BEGIN
        SELECT @VNEXTSTATUS = 63
        SELECT @VACTIONLABEL = 'DELIVERED'
    END
    ELSE
    BEGIN
        RAISERROR 20132 'Invalid fulfillment status. Expected PACKING/CONFIRMED, READY, DISPATCHED, or DELIVERED'
        RETURN 1
    END

    BEGIN TRANSACTION

    SELECT @VCURRSTATUS = STATUSID
    FROM   dbo.CMS_OFFBOOK HOLDLOCK
    WHERE  OFFBOOKID = @PBOOKINGID

    IF @VCURRSTATUS IS NULL
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20133 'Official Booking not found'
        RETURN 1
    END

    IF @VCURRSTATUS NOT IN (37, 61, 62, 63)
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20134 'Booking must be Confirmed before updating kitchen fulfillment status'
        RETURN 1
    END

    UPDATE dbo.CMS_OFFBOOK
    SET    STATUSID  = @VNEXTSTATUS,
           UPDATEDBY = @PUSERID,
           UPDATEDAT = GETDATE()
    WHERE  OFFBOOKID = @PBOOKINGID
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20135 'Failed to update official booking fulfillment status'
        RETURN 1
    END

    INSERT INTO dbo.CMS_OFFAPPR (OFFBOOKID, ACTIONBY, ACTIONROLE, ACTIONCODE, REJREASON)
    VALUES (@PBOOKINGID, @PUSERID, 'KITCHEN_STAFF', @VACTIONLABEL, NULL)
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20136 'Failed to record fulfillment audit log'
        RETURN 1
    END

    COMMIT TRANSACTION

    SELECT
        ob.OFFBOOKID,
        ob.BOOKNO,
        ob.STATUSID,
        st.STATUSCODE,
        st.STATUSNAME
    FROM dbo.CMS_OFFBOOK ob
    JOIN dbo.CMS_STATUS st ON st.STATUSID = ob.STATUSID
    WHERE ob.OFFBOOKID = @PBOOKINGID

    RETURN 0
END
GO


/* ============================================================
   13. CMSOFFUPDATEDISHPREP — Daily Kitchen Dish Batch Cooking Status
   Tracks bulk recipe status ('PENDING', 'COOKING', 'READY') per canteen & date.
   ============================================================ */
IF OBJECT_ID('dbo.CMSOFFUPDATEDISHPREP') IS NOT NULL DROP PROCEDURE dbo.CMSOFFUPDATEDISHPREP
GO
CREATE PROCEDURE dbo.CMSOFFUPDATEDISHPREP
    @PCANTEENID  INT,
    @PPREPDATE   DATETIME,
    @PMENUITEMID INT,
    @PSTATUS     VARCHAR(20),
    @PUSERID     INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VUPPERSTATUS VARCHAR(20)
    DECLARE @VPREPDATE    DATETIME
    DECLARE @VNOW         DATETIME
    DECLARE @VERR         INT

    IF @PCANTEENID IS NULL OR @PPREPDATE IS NULL OR @PMENUITEMID IS NULL
       OR @PSTATUS IS NULL OR @PUSERID IS NULL
    BEGIN
        RAISERROR 20137 'Canteen ID, prep date, menu item ID, status, and user ID are required'
        RETURN 1
    END

    SELECT @VUPPERSTATUS = UPPER(LTRIM(RTRIM(@PSTATUS)))
    IF @VUPPERSTATUS NOT IN ('PENDING', 'COOKING', 'READY')
    BEGIN
        RAISERROR 20138 'Invalid dish prep status. Expected PENDING, COOKING, or READY'
        RETURN 1
    END

    -- Normalize PREPDATE to midnight to satisfy CK_OP_PREPDATE
    SELECT @VPREPDATE = CONVERT(DATETIME, CONVERT(CHAR(8), @PPREPDATE, 112))
    SELECT @VNOW      = GETDATE()

    BEGIN TRANSACTION

    IF EXISTS (
        SELECT 1
        FROM   dbo.CMS_OFFPREP HOLDLOCK
        WHERE  CANTEENID  = @PCANTEENID
          AND  PREPDATE   = @VPREPDATE
          AND  MENUITEMID = @PMENUITEMID
    )
    BEGIN
        UPDATE dbo.CMS_OFFPREP
        SET    STATUS    = @VUPPERSTATUS,
               UPDATEDBY = @PUSERID,
               UPDATEDAT = @VNOW
        WHERE  CANTEENID  = @PCANTEENID
          AND  PREPDATE   = @VPREPDATE
          AND  MENUITEMID = @PMENUITEMID
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20139 'Failed to update dish preparation status'
            RETURN 1
        END
    END
    ELSE
    BEGIN
        INSERT INTO dbo.CMS_OFFPREP (CANTEENID, PREPDATE, MENUITEMID, STATUS, UPDATEDBY, UPDATEDAT)
        VALUES (@PCANTEENID, @VPREPDATE, @PMENUITEMID, @VUPPERSTATUS, @PUSERID, @VNOW)
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20140 'Failed to insert dish preparation status'
            RETURN 1
        END
    END

    COMMIT TRANSACTION

    SELECT
        @PCANTEENID   AS CANTEENID,
        @VPREPDATE    AS PREPDATE,
        @PMENUITEMID  AS MENUITEMID,
        @VUPPERSTATUS AS STATUS,
        @VNOW         AS UPDATEDAT

    RETURN 0
END
GO

PRINT 'OFFICIAL_WRITE_PROCEDURES compiled successfully.'
GO

