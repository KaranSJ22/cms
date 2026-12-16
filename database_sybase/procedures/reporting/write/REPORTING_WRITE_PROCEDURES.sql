/* ============================================================
   REPORTING_WRITE_PROCEDURES.sql — Sybase ASE 16
   Bulk Pre-Booking Operations
   ============================================================ */

USE CMS_DB
GO

/* ============================================================
   CMSBULKBOOK
   Places pre-bookings (PB) for @PDAYCOUNT consecutive days
   (must be 7 or 30) starting from @PSTARTDATE.

   @PITEMSJSON format: [{"MENUITEMID": 5, "QTY": 1}, ...]
   Returns one result set: a SUMMARY row followed by tagged DETAIL rows.
   Summary totals are repeated; detail columns are NULL on the SUMMARY row.
   ============================================================ */
IF OBJECT_ID('dbo.CMSBULKBOOK') IS NOT NULL DROP PROCEDURE dbo.CMSBULKBOOK
GO
CREATE PROCEDURE dbo.CMSBULKBOOK
    @PCUSTOMERID INT,
    @PSERVICEID  INT,
    @PSTARTDATE  DATETIME,
    @PDAYCOUNT   INT,
    @PITEMSJSON  VARCHAR(8000),
    @PBOOKEDBY   INT
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VI            INT
    DECLARE @VSTARTDATE    DATETIME
    DECLARE @VCURDATE      DATETIME
    DECLARE @VDAYSLOTID    INT
    DECLARE @VBOOKUNTIL    DATETIME
    DECLARE @VEXISTINGPB   INT
    DECLARE @VBOOKTYPEID   INT
    DECLARE @VBOOKTYPEST   INT
    DECLARE @VCTYPECODE    VARCHAR(20)
    DECLARE @VCUSTSTATUSID INT
    DECLARE @VSERVSTATUSID INT
    DECLARE @VSERVCODE     VARCHAR(20)
    DECLARE @VSERVPFX      VARCHAR(5)
    DECLARE @VBOOKID       INT
    DECLARE @VBOOKNO       VARCHAR(35)
    DECLARE @VAUTOREFNO    VARCHAR(80)
    DECLARE @VBOOKSEQ      BIGINT
    DECLARE @VLASTNO       BIGINT
    DECLARE @VTOTALITEMS   INT
    DECLARE @VTOTALQTY     INT
    DECLARE @VTOTALAMOUNT  DECIMAL(12,2)
    DECLARE @VBOOKED       INT
    DECLARE @VSKIPPED      INT
    DECLARE @VSKIPREASON   VARCHAR(255)
    DECLARE @VCONTINUE     TINYINT
    DECLARE @VINVALIDCOUNT INT
    DECLARE @VWALLETID     INT
    DECLARE @VWALLETBAL    DECIMAL(12,2)
    DECLARE @VWALLETRES    DECIMAL(12,2)
    DECLARE @VCRSTATUSID   INT
    DECLARE @VCANSTATUSID  INT
    DECLARE @VITEMCOUNT    INT
    DECLARE @VDISTINCTCNT  INT
    DECLARE @VDAYERR       INT
    DECLARE @VERR          INT
    DECLARE @VRC           INT
    DECLARE @VLOCKCNT      INT

    -- JSON parser state
    DECLARE @VWORK         VARCHAR(8000)
    DECLARE @VOPENBRACE    INT
    DECLARE @VCLOSEBRACE   INT
    DECLARE @VOBJ          VARCHAR(8000)
    DECLARE @VPOS          INT
    DECLARE @VLEN          INT
    DECLARE @VCHAR         CHAR(1)
    DECLARE @VTOKEN        VARCHAR(30)
    DECLARE @VMENUITEMID   INT
    DECLARE @VQTY          INT

    SELECT @VBOOKED = 0, @VSKIPPED = 0

    -- Global input validation
    IF @PCUSTOMERID IS NULL
    BEGIN
        RAISERROR 20200 'Customer ID is required'
        RETURN 1
    END
    IF @PSERVICEID IS NULL
    BEGIN
        RAISERROR 20201 'Service ID is required'
        RETURN 1
    END
    IF @PSTARTDATE IS NULL
    BEGIN
        RAISERROR 20202 'Start date is required'
        RETURN 1
    END
    IF @PDAYCOUNT IS NULL OR @PDAYCOUNT NOT IN (7, 30)
    BEGIN
        RAISERROR 20203 'Day count must be 7 or 30'
        RETURN 1
    END
    IF @PBOOKEDBY IS NULL
    BEGIN
        RAISERROR 20204 'Booked By user ID is required'
        RETURN 1
    END
    IF @PITEMSJSON IS NULL OR LTRIM(RTRIM(@PITEMSJSON)) = '' OR CHARINDEX('{', @PITEMSJSON) = 0
    BEGIN
        RAISERROR 20205 'At least one booking item is required in PITEMSJSON'
        RETURN 1
    END

    SELECT @VSTARTDATE = CONVERT(DATETIME, CONVERT(CHAR(8), @PSTARTDATE, 112))

    -- Lookup commonly used booking statuses
    SELECT @VCRSTATUSID = STATUSID FROM dbo.CMS_STATUS WHERE STATUSCODE = 'CRT' AND STATUSGRP = 'BOOKING'
    SELECT @VCANSTATUSID = STATUSID FROM dbo.CMS_STATUS WHERE STATUSCODE = 'CAN' AND STATUSGRP = 'BOOKING'
    IF @VCRSTATUSID IS NULL SELECT @VCRSTATUSID = 30
    IF @VCANSTATUSID IS NULL SELECT @VCANSTATUSID = 33

    -- Parse @PITEMSJSON once before the day loop
    CREATE TABLE #BULK_ITEMS (
        MENUITEMID INT NOT NULL,
        QTY        INT NOT NULL
    )

    SELECT @VWORK = @PITEMSJSON
    WHILE CHARINDEX('{', @VWORK) > 0
    BEGIN
        SELECT @VOPENBRACE = CHARINDEX('{', @VWORK)
        SELECT @VCLOSEBRACE = CHARINDEX('}', @VWORK)
        IF @VCLOSEBRACE = 0 OR @VCLOSEBRACE <= @VOPENBRACE
        BEGIN
            DROP TABLE #BULK_ITEMS
            RAISERROR 20206 'Malformed JSON object in PITEMSJSON'
            RETURN 1
        END

        SELECT @VOBJ = SUBSTRING(@VWORK, @VOPENBRACE + 1, @VCLOSEBRACE - @VOPENBRACE - 1)
        SELECT @VLEN = DATALENGTH(@VOBJ)
        SELECT @VMENUITEMID = NULL, @VQTY = NULL

        -- Extract MENUITEMID
        IF CHARINDEX('MENUITEMID', UPPER(@VOBJ)) > 0
        BEGIN
            SELECT @VPOS = CHARINDEX('MENUITEMID', UPPER(@VOBJ)) + 10
            WHILE @VPOS <= @VLEN AND SUBSTRING(@VOBJ, @VPOS, 1) IN ('"', ':', ' ', CHAR(9))
                SELECT @VPOS = @VPOS + 1

            SELECT @VTOKEN = NULL
            WHILE @VPOS <= @VLEN
            BEGIN
                SELECT @VCHAR = SUBSTRING(@VOBJ, @VPOS, 1)
                IF @VCHAR IN (',', ' ', CHAR(9), CHAR(10), CHAR(13))
                    BREAK
                IF @VCHAR <> '"'
                    SELECT @VTOKEN = COALESCE(@VTOKEN, '') + @VCHAR
                SELECT @VPOS = @VPOS + 1
            END

            SELECT @VTOKEN = LTRIM(RTRIM(COALESCE(@VTOKEN, '')))
            IF @VTOKEN <> '' AND PATINDEX('%[^0-9]%', @VTOKEN) = 0
                SELECT @VMENUITEMID = CONVERT(INT, @VTOKEN)
        END

        -- Extract QTY
        IF CHARINDEX('QTY', UPPER(@VOBJ)) > 0
        BEGIN
            SELECT @VPOS = CHARINDEX('QTY', UPPER(@VOBJ)) + 3
            WHILE @VPOS <= @VLEN AND SUBSTRING(@VOBJ, @VPOS, 1) IN ('"', ':', ' ', CHAR(9))
                SELECT @VPOS = @VPOS + 1

            SELECT @VTOKEN = NULL
            WHILE @VPOS <= @VLEN
            BEGIN
                SELECT @VCHAR = SUBSTRING(@VOBJ, @VPOS, 1)
                IF @VCHAR IN (',', ' ', CHAR(9), CHAR(10), CHAR(13))
                    BREAK
                IF @VCHAR <> '"'
                    SELECT @VTOKEN = COALESCE(@VTOKEN, '') + @VCHAR
                SELECT @VPOS = @VPOS + 1
            END

            SELECT @VTOKEN = LTRIM(RTRIM(COALESCE(@VTOKEN, '')))
            IF @VTOKEN <> '' AND PATINDEX('%[^0-9]%', @VTOKEN) = 0
                SELECT @VQTY = CONVERT(INT, @VTOKEN)
        END

        IF @VMENUITEMID IS NULL OR @VMENUITEMID <= 0 OR @VQTY IS NULL OR @VQTY < 1
        BEGIN
            DROP TABLE #BULK_ITEMS
            RAISERROR 20207 'Invalid MENUITEMID or QTY in PITEMSJSON'
            RETURN 1
        END

        INSERT INTO #BULK_ITEMS (MENUITEMID, QTY) VALUES (@VMENUITEMID, @VQTY)
        SELECT @VWORK = SUBSTRING(@VWORK, @VCLOSEBRACE + 1, 8000)
    END

    SELECT @VITEMCOUNT = COUNT(*) FROM #BULK_ITEMS
    IF @VITEMCOUNT = 0
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20205 'At least one booking item is required in PITEMSJSON'
        RETURN 1
    END

    SELECT @VDISTINCTCNT = COUNT(DISTINCT MENUITEMID) FROM #BULK_ITEMS
    IF @VDISTINCTCNT <> @VITEMCOUNT
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20208 'Duplicate MENUITEMID entries in PITEMSJSON are not allowed'
        RETURN 1
    END

    -- Validate customer
    SELECT @VCTYPECODE = CT.CTYPECODE, @VCUSTSTATUSID = C.STATUSID
    FROM   dbo.CMS_CUSTOMER C
    JOIN   dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = C.CTYPEID
    WHERE  C.CUSTOMERID = @PCUSTOMERID

    IF @VCTYPECODE IS NULL
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20209 'Customer not found'
        RETURN 1
    END
    IF @VCUSTSTATUSID <> 10
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20210 'Customer is not active'
        RETURN 1
    END

    -- Validate service
    SELECT @VSERVCODE = SERVCODE, @VSERVSTATUSID = STATUSID
    FROM   dbo.CMS_SERVICE
    WHERE  SERVICEID = @PSERVICEID

    IF @VSERVCODE IS NULL
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20211 'Service not found'
        RETURN 1
    END
    IF @VSERVSTATUSID <> 10
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20212 'Service is not active'
        RETURN 1
    END

    SELECT @VSERVPFX = UPPER(SUBSTRING(@VSERVCODE, 1, 2))

    -- Resolve PB booking type
    SELECT @VBOOKTYPEID = BT.BOOKTYPEID, @VBOOKTYPEST = BT.STATUSID
    FROM   dbo.CMS_BOOKTYPE BT
    JOIN   dbo.CMS_STATUS ST ON ST.STATUSID = BT.STATUSID
    WHERE  BT.BOOKTYPECODE = 'PB'
      AND  ST.STATUSCODE = 'ACT'

    IF @VBOOKTYPEID IS NULL
    BEGIN
        DROP TABLE #BULK_ITEMS
        RAISERROR 20213 'PB booking type not found or inactive'
        RETURN 1
    END

    CREATE TABLE #TMP_BULKRESULT (
        SERVICEDATE DATETIME     NOT NULL,
        RESULT      VARCHAR(10)  NOT NULL,
        BOOKID      INT          NULL,
        BOOKNO      VARCHAR(35)  NULL,
        SKIPREASON  VARCHAR(255) NULL
    )

    CREATE TABLE #DAY_LINES (
        DAYMENUID  INT           NOT NULL,
        MENUITEMID INT           NOT NULL,
        QTY        INT           NOT NULL,
        RATE       DECIMAL(10,2) NOT NULL,
        AMOUNT     DECIMAL(12,2) NOT NULL
    )

    -- Per-day loop
    SELECT @VI = 0
    WHILE @VI < @PDAYCOUNT
    BEGIN
        SELECT @VCURDATE    = DATEADD(day, @VI, @VSTARTDATE)
        SELECT @VSKIPREASON = NULL
        SELECT @VCONTINUE   = 0
        SELECT @VDAYSLOTID  = NULL
        SELECT @VBOOKUNTIL  = NULL

        -- Guard 1: duplicate booking
        SELECT @VEXISTINGPB = COUNT(*)
        FROM   dbo.CMS_BOOKING
        WHERE  CUSTOMERID  = @PCUSTOMERID
          AND  SERVICEID   = @PSERVICEID
          AND  SERVICEDATE = @VCURDATE
          AND  BOOKTYPEID  = @VBOOKTYPEID
          AND  STATUSID    <> @VCANSTATUSID

        IF @VEXISTINGPB > 0
        BEGIN
            SELECT @VSKIPREASON = 'Already has an active booking for this date'
            SELECT @VCONTINUE   = 1
        END

        -- Guard 2: approved day slot + pre-book menu must exist
        IF @VCONTINUE = 0
        BEGIN
            SELECT TOP 1 @VDAYSLOTID = DS.DAYSLOTID, @VBOOKUNTIL = MIN(DM.BOOKUNTIL)
            FROM   dbo.CMS_DAYSLOT DS
            JOIN   dbo.CMS_DAYMENU DM ON DM.DAYSLOTID = DS.DAYSLOTID
            WHERE  DS.SERVICEID    = @PSERVICEID
              AND  DS.SERVICEDATE  = @VCURDATE
              AND  DS.STATUSID     = 10
              AND  DS.APPRSTATUSID = 22
              AND  DM.STATUSID     = 10
              AND  DM.ISPREBOOK    = 1
            GROUP BY DS.DAYSLOTID
            ORDER BY DS.DAYSLOTID

            IF @VDAYSLOTID IS NULL
            BEGIN
                SELECT @VSKIPREASON = 'No approved pre-book menu for this date'
                SELECT @VCONTINUE   = 1
            END
        END

        -- Guard 3: booking window open
        IF @VCONTINUE = 0 AND GETDATE() > @VBOOKUNTIL
        BEGIN
            SELECT @VSKIPREASON = 'Booking window has closed for this date'
            SELECT @VCONTINUE   = 1
        END

        -- Guard 4: all requested items available on this date's menu
        IF @VCONTINUE = 0
        BEGIN
            SELECT @VINVALIDCOUNT = COUNT(*)
            FROM   #BULK_ITEMS I
            LEFT JOIN dbo.CMS_DAYMENU DM
                ON DM.DAYSLOTID  = @VDAYSLOTID
               AND DM.MENUITEMID = I.MENUITEMID
               AND DM.STATUSID   = 10
               AND DM.ISPREBOOK  = 1
            LEFT JOIN dbo.CMS_MENUITEM MI
                ON MI.MENUITEMID = I.MENUITEMID
            WHERE  DM.DAYMENUID IS NULL
               OR  I.QTY > DM.MAXQTY
               OR  MI.STATUSID <> 10

            IF @VINVALIDCOUNT > 0
            BEGIN
                SELECT @VSKIPREASON = 'One or more requested items not available on this date'
                SELECT @VCONTINUE   = 1
            END
        END

        -- All guards passed: place isolated per-date booking
        IF @VCONTINUE = 0
        BEGIN
            SELECT @VDAYERR = 0
            TRUNCATE TABLE #DAY_LINES

            BEGIN TRANSACTION

            -- Re-verify duplicate inside transaction with lock
            SELECT @VEXISTINGPB = COUNT(*)
            FROM   dbo.CMS_BOOKING HOLDLOCK
            WHERE  CUSTOMERID  = @PCUSTOMERID
              AND  SERVICEID   = @PSERVICEID
              AND  SERVICEDATE = @VCURDATE
              AND  BOOKTYPEID  = @VBOOKTYPEID
              AND  STATUSID    <> @VCANSTATUSID

            IF @VEXISTINGPB > 0
                SELECT @VDAYERR = 1

            IF @VDAYERR = 0
            BEGIN
                SELECT @VLOCKCNT = COUNT(*)
                FROM   dbo.CMS_DAYMENU DM HOLDLOCK
                JOIN   #BULK_ITEMS I ON I.MENUITEMID = DM.MENUITEMID
                WHERE  DM.DAYSLOTID = @VDAYSLOTID

                INSERT INTO #DAY_LINES (DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT)
                SELECT
                    DM.DAYMENUID,
                    DM.MENUITEMID,
                    I.QTY,
                    COALESCE((
                        SELECT IPD.PRICE
                        FROM   dbo.CMS_ITEMPRICE IP
                        JOIN   dbo.CMS_ITMPRICDT IPD  ON IPD.ITEMPRICEID = IP.ITEMPRICEID
                        JOIN   dbo.CMS_CUSTTYPE  CT   ON CT.CTYPEID      = IPD.CTYPEID
                        JOIN   dbo.CMS_STATUS    IPST ON IPST.STATUSID   = IP.STATUSID
                        WHERE  IP.MENUITEMID   = DM.MENUITEMID
                          AND  CT.CTYPECODE    = @VCTYPECODE
                          AND  IPST.STATUSCODE = 'ACT'
                          AND  IP.EFFFROM      = (
                              SELECT MAX(IP2.EFFFROM)
                              FROM   dbo.CMS_ITEMPRICE IP2
                              JOIN   dbo.CMS_ITMPRICDT IPD2  ON IPD2.ITEMPRICEID = IP2.ITEMPRICEID
                              JOIN   dbo.CMS_CUSTTYPE  CT2   ON CT2.CTYPEID      = IPD2.CTYPEID
                              JOIN   dbo.CMS_STATUS    IPST2 ON IPST2.STATUSID   = IP2.STATUSID
                              WHERE  IP2.MENUITEMID   = DM.MENUITEMID
                                AND  CT2.CTYPECODE    = @VCTYPECODE
                                AND  IP2.EFFFROM     <= @VCURDATE
                                AND  IPST2.STATUSCODE = 'ACT'
                          )
                    ), 0),
                    0
                FROM #BULK_ITEMS I
                JOIN dbo.CMS_DAYMENU DM
                  ON DM.DAYSLOTID  = @VDAYSLOTID
                 AND DM.MENUITEMID = I.MENUITEMID
                 AND DM.STATUSID   = 10
                 AND DM.ISPREBOOK  = 1

                SELECT @VERR = @@error
                IF @VERR <> 0
                    SELECT @VDAYERR = 1
                ELSE
                    UPDATE #DAY_LINES SET AMOUNT = QTY * RATE
            END

            IF @VDAYERR = 0
            BEGIN
                SELECT
                    @VTOTALITEMS  = COUNT(*),
                    @VTOTALQTY    = COALESCE(SUM(QTY), 0),
                    @VTOTALAMOUNT = COALESCE(SUM(AMOUNT), 0.00)
                FROM #DAY_LINES

                IF @VTOTALITEMS <> @VITEMCOUNT
                    SELECT @VDAYERR = 1
            END

            -- Wallet debit for wallet-based customer types
            IF @VDAYERR = 0 AND @VCTYPECODE IN ('CNT', 'VIS', 'CONT', 'CONTEMP', 'VISITOR')
            BEGIN
                SELECT @VWALLETID = NULL, @VWALLETBAL = 0.00, @VWALLETRES = 0.00
                SELECT @VWALLETID = W.WALLETID, @VWALLETBAL = W.BALANCE, @VWALLETRES = W.RESERVEDAMT
                FROM   dbo.CMS_WALLET W HOLDLOCK
                JOIN   dbo.CMS_STATUS WST ON WST.STATUSID = W.STATUSID
                WHERE  W.CUSTOMERID   = @PCUSTOMERID
                  AND  WST.STATUSCODE = 'ACT'

                IF @VWALLETID IS NULL OR @VTOTALAMOUNT > (@VWALLETBAL - @VWALLETRES)
                BEGIN
                    SELECT @VDAYERR = 1
                END
                ELSE
                BEGIN
                    UPDATE dbo.CMS_WALLET
                    SET    BALANCE = BALANCE - @VTOTALAMOUNT
                    WHERE  WALLETID = @VWALLETID

                    SELECT @VERR = @@error
                    IF @VERR <> 0
                        SELECT @VDAYERR = 1
                END
            END

            -- Allocate booking sequence & number via CMS_BOOKCTR (BOOKSEQNO is NOT NULL in CMS_BOOKING)
            IF @VDAYERR = 0
            BEGIN
                SELECT @VLASTNO = NULL
                SELECT @VLASTNO = LASTNO
                FROM   dbo.CMS_BOOKCTR HOLDLOCK
                WHERE  BOOKTYPEID = @VBOOKTYPEID AND SERVICEID = @PSERVICEID

                IF @VLASTNO IS NULL
                BEGIN
                    INSERT INTO dbo.CMS_BOOKCTR (BOOKTYPEID, SERVICEID, LASTNO)
                    VALUES (@VBOOKTYPEID, @PSERVICEID, 0)
                    SELECT @VERR = @@error
                    IF @VERR <> 0
                        SELECT @VDAYERR = 1
                    SELECT @VLASTNO = 0
                END

                IF @VDAYERR = 0
                BEGIN
                    SELECT @VBOOKSEQ = @VLASTNO + 1
                    UPDATE dbo.CMS_BOOKCTR
                    SET    LASTNO = @VBOOKSEQ
                    WHERE  BOOKTYPEID = @VBOOKTYPEID AND SERVICEID = @PSERVICEID
                    SELECT @VERR = @@error
                    IF @VERR <> 0
                        SELECT @VDAYERR = 1
                END

                IF @VDAYERR = 0
                BEGIN
                    SELECT @VBOOKNO = 'PB-' + @VSERVPFX +
                        CASE WHEN @VBOOKSEQ < 1000 THEN RIGHT('000' + CONVERT(VARCHAR(20), @VBOOKSEQ), 3)
                             ELSE CONVERT(VARCHAR(20), @VBOOKSEQ) END
                END
            END

            -- Insert booking header
            IF @VDAYERR = 0
            BEGIN
                INSERT INTO dbo.CMS_BOOKING (
                    BOOKNO, BOOKTYPEID, CUSTOMERID, SERVICEID, SERVICEDATE,
                    STATUSID, BOOKSEQNO, TOTALITEMS, TOTALQTY, TOTALAMOUNT,
                    BOOKEDBY, BOOKEDAT, CREATEDBY
                ) VALUES (
                    @VBOOKNO, @VBOOKTYPEID, @PCUSTOMERID, @PSERVICEID, @VCURDATE,
                    @VCRSTATUSID, @VBOOKSEQ, @VTOTALITEMS, @VTOTALQTY, @VTOTALAMOUNT,
                    @PBOOKEDBY, GETDATE(), @PBOOKEDBY
                )
                SELECT @VERR = @@error, @VBOOKID = @@identity
                IF @VERR <> 0 OR @VBOOKID IS NULL
                    SELECT @VDAYERR = 1
            END

            -- Record wallet transaction
            IF @VDAYERR = 0 AND @VCTYPECODE IN ('CNT', 'VIS', 'CONT', 'CONTEMP', 'VISITOR')
            BEGIN
                EXEC @VRC = dbo.CMSGENAUTO 'CMS_WALLETTRAN', 'REFNO', @VAUTOREFNO OUTPUT
                IF @VRC <> 0
                BEGIN
                    SELECT @VDAYERR = 1
                END
                ELSE
                BEGIN
                    INSERT INTO dbo.CMS_WALLETTRAN (
                        WALLETID, BOOKID, TRANSTYPE, SOURCECODE,
                        AMOUNT, BALBEFORE, BALAFTER, PAYMENTMETHOD,
                        REFNO, STATUSID, CREATEDBY, REMARKS
                    ) VALUES (
                        @VWALLETID, @VBOOKID, 'DEBIT', 'BOOKING',
                        @VTOTALAMOUNT, @VWALLETBAL, @VWALLETBAL - @VTOTALAMOUNT, 'WALLET',
                        @VAUTOREFNO, 44, @PBOOKEDBY, 'Bulk pre-booking #' + @VBOOKNO
                    )
                    SELECT @VERR = @@error
                    IF @VERR <> 0
                        SELECT @VDAYERR = 1
                END
            END

            -- Insert booking items
            IF @VDAYERR = 0
            BEGIN
                INSERT INTO dbo.CMS_BOOKITEM (BOOKID, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT, STATUSID)
                SELECT @VBOOKID, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT, @VCRSTATUSID
                FROM   #DAY_LINES
                SELECT @VERR = @@error
                IF @VERR <> 0
                    SELECT @VDAYERR = 1
            END

            -- Insert PB active guard record
            IF @VDAYERR = 0
            BEGIN
                INSERT INTO dbo.CMS_PBACTIVE (CUSTOMERID, SERVICEID, SERVICEDATE, BOOKID)
                VALUES (@PCUSTOMERID, @PSERVICEID, @VCURDATE, @VBOOKID)
                SELECT @VERR = @@error
                IF @VERR <> 0
                    SELECT @VDAYERR = 1
            END

            IF @VDAYERR = 0
            BEGIN
                COMMIT TRANSACTION
                INSERT INTO #TMP_BULKRESULT (SERVICEDATE, RESULT, BOOKID, BOOKNO, SKIPREASON)
                VALUES (@VCURDATE, 'BOOKED', @VBOOKID, @VBOOKNO, NULL)
                SELECT @VBOOKED = @VBOOKED + 1
            END
            ELSE
            BEGIN
                ROLLBACK TRANSACTION
                INSERT INTO #TMP_BULKRESULT (SERVICEDATE, RESULT, BOOKID, BOOKNO, SKIPREASON)
                VALUES (@VCURDATE, 'SKIPPED', NULL, NULL, 'Booking failed (concurrent conflict or system error)')
                SELECT @VSKIPPED = @VSKIPPED + 1
            END
        END
        ELSE
        BEGIN
            INSERT INTO #TMP_BULKRESULT (SERVICEDATE, RESULT, BOOKID, BOOKNO, SKIPREASON)
            VALUES (@VCURDATE, 'SKIPPED', NULL, NULL, @VSKIPREASON)
            SELECT @VSKIPPED = @VSKIPPED + 1
        END

        SELECT @VI = @VI + 1
    END

    -- Single result set: one SUMMARY row followed by DETAIL rows.
    SELECT 'SUMMARY' AS ROWTYPE,
           @PDAYCOUNT AS TOTALATTEMPTED,
           @VBOOKED AS TOTALBOOKED,
           @VSKIPPED AS TOTALSKIPPED,
           CAST(NULL AS DATETIME) AS SERVICEDATE,
           CAST(NULL AS VARCHAR(20)) AS RESULT,
           CAST(NULL AS INT) AS BOOKID,
           CAST(NULL AS VARCHAR(50)) AS BOOKNO,
           CAST(NULL AS VARCHAR(255)) AS SKIPREASON
    UNION ALL
    SELECT 'DETAIL' AS ROWTYPE,
           @PDAYCOUNT AS TOTALATTEMPTED,
           @VBOOKED AS TOTALBOOKED,
           @VSKIPPED AS TOTALSKIPPED,
           SERVICEDATE, RESULT, BOOKID, BOOKNO, SKIPREASON
    FROM #TMP_BULKRESULT
    ORDER BY ROWTYPE, SERVICEDATE

    DROP TABLE #DAY_LINES
    DROP TABLE #TMP_BULKRESULT
    DROP TABLE #BULK_ITEMS

    RETURN 0
END
GO
