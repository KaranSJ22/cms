USE cowaa
GO

IF OBJECT_ID('dbo.CMSADDBOOK') IS NOT NULL DROP PROCEDURE dbo.CMSADDBOOK
GO
CREATE PROCEDURE dbo.CMSADDBOOK
    @PBOOKTYPECODE VARCHAR(10),
    @PCUSTOMERID   INT,
    @PSERVICEID    INT,
    @PSERVICEDATE  DATETIME,
    @PITEMSJSON    VARCHAR(8000),
    @PBOOKEDBY     INT,
    @PREMARKS      VARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VBOOKTYPEID INT, @VBOOKTYPESTATUSID INT
    DECLARE @VCTYPECODE VARCHAR(20), @VCUSTSTATUSID INT
    DECLARE @VSERVPFX VARCHAR(5), @VSERVSTATUSID INT
    DECLARE @VBOOKID INT, @VBOOKNO VARCHAR(35), @VBOOKSEQ BIGINT, @VLASTNO BIGINT
    DECLARE @VBOOKCOUNT INT, @VITEMCOUNT INT, @VDISTINCTCOUNT INT
    DECLARE @VTOTALITEMS INT, @VTOTALQTY INT, @VTOTALAMOUNT DECIMAL(12,2)
    DECLARE @VWALLETID INT, @VWALLETBALANCE DECIMAL(12,2), @VWALLETRESERVED DECIMAL(12,2)
    DECLARE @VAUTOREFNO VARCHAR(80), @VRC INT, @VERR INT, @VLOCKCOUNT INT

    -- JSON parser state
    DECLARE @VWORK VARCHAR(8000), @VOPENBRACE INT, @VCLOSEBRACE INT, @VOBJ VARCHAR(8000)
    DECLARE @VPOS INT, @VLEN INT, @VCHAR CHAR(1), @VTOKEN VARCHAR(30)
    DECLARE @VDAYMENUID INT, @VQTY INT, @VITEMNO INT

    IF @PBOOKTYPECODE IS NULL OR @PBOOKTYPECODE NOT IN ('PB','KS') OR
       @PCUSTOMERID IS NULL OR @PSERVICEID IS NULL OR @PSERVICEDATE IS NULL OR
       @PBOOKEDBY IS NULL
    BEGIN
        RAISERROR 20401 'Booking type, customer, service, date and booking user are required'
        RETURN 1
    END
    IF @PITEMSJSON IS NULL OR LTRIM(RTRIM(@PITEMSJSON)) = '' OR CHARINDEX('{', @PITEMSJSON) = 0
    BEGIN
        RAISERROR 20403 'At least one booking item is required in PITEMSJSON'
        RETURN 1
    END

    CREATE TABLE #BOOKREQ (
        GROUPNO INT NOT NULL,
        ITEMNO INT NOT NULL,
        DAYMENUID INT NULL,
        QTY INT NULL
    )

    SELECT @VWORK = @PITEMSJSON, @VITEMNO = 0
    WHILE CHARINDEX('{', @VWORK) > 0
    BEGIN
        SELECT @VOPENBRACE  = CHARINDEX('{', @VWORK)
        SELECT @VCLOSEBRACE = CHARINDEX('}', @VWORK)
        IF @VCLOSEBRACE = 0 OR @VCLOSEBRACE <= @VOPENBRACE
        BEGIN
            DROP TABLE #BOOKREQ
            RAISERROR 20404 'Malformed JSON object in PITEMSJSON'
            RETURN 1
        END

        SELECT @VOBJ = SUBSTRING(@VWORK, @VOPENBRACE + 1, @VCLOSEBRACE - @VOPENBRACE - 1)
        SELECT @VLEN = DATALENGTH(@VOBJ)
        SELECT @VDAYMENUID = NULL, @VQTY = NULL

        -- Extract DAYMENUID
        IF CHARINDEX('DAYMENUID', UPPER(@VOBJ)) > 0
        BEGIN
            SELECT @VPOS = CHARINDEX('DAYMENUID', UPPER(@VOBJ)) + 9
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
                SELECT @VDAYMENUID = CONVERT(INT, @VTOKEN)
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

        IF @VDAYMENUID IS NULL OR @VDAYMENUID <= 0 OR @VQTY IS NULL OR @VQTY < 1
        BEGIN
            DROP TABLE #BOOKREQ
            RAISERROR 20404 'Booking items contain invalid DAYMENUID or QTY'
            RETURN 1
        END

        SELECT @VITEMNO = @VITEMNO + 1
        INSERT INTO #BOOKREQ (GROUPNO, ITEMNO, DAYMENUID, QTY)
        VALUES (1, @VITEMNO, @VDAYMENUID, @VQTY)

        SELECT @VWORK = SUBSTRING(@VWORK, @VCLOSEBRACE + 1, 8000)
    END

    SELECT @VITEMCOUNT = COUNT(*) FROM #BOOKREQ
    IF @VITEMCOUNT = 0
    BEGIN
        DROP TABLE #BOOKREQ
        RAISERROR 20403 'At least one booking item is required in PITEMSJSON'
        RETURN 1
    END
    SELECT @VDISTINCTCOUNT = COUNT(*) FROM (SELECT DAYMENUID FROM #BOOKREQ GROUP BY DAYMENUID) D
    IF @VDISTINCTCOUNT <> @VITEMCOUNT
    BEGIN
        DROP TABLE #BOOKREQ
        RAISERROR 20405 'Duplicate day menu items in the same booking are not allowed'
        RETURN 1
    END

    CREATE TABLE #BOOKPRICE (
        DAYMENUID INT NOT NULL,
        MENUITEMID INT NOT NULL,
        QTY INT NOT NULL,
        RATE DECIMAL(10,2) NOT NULL,
        AMOUNT DECIMAL(12,2) NOT NULL
    )

    BEGIN TRANSACTION

    SELECT @VBOOKTYPEID = BOOKTYPEID, @VBOOKTYPESTATUSID = STATUSID
    FROM dbo.CMS_BOOKTYPE WHERE BOOKTYPECODE = @PBOOKTYPECODE
    IF @VBOOKTYPEID IS NULL OR @VBOOKTYPESTATUSID <> 10
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20406 'Booking type is missing or inactive'
        RETURN 1
    END

    SELECT @VCTYPECODE = CT.CTYPECODE, @VCUSTSTATUSID = C.STATUSID
    FROM dbo.CMS_CUSTOMER C JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = C.CTYPEID
    WHERE C.CUSTOMERID = @PCUSTOMERID
    IF @VCTYPECODE IS NULL OR @VCUSTSTATUSID <> 10
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20407 'Customer not found or inactive'
        RETURN 1
    END

    SELECT @VSERVPFX = UPPER(SUBSTRING(SERVCODE, 1, 2)), @VSERVSTATUSID = STATUSID
    FROM dbo.CMS_SERVICE WHERE SERVICEID = @PSERVICEID
    IF @VSERVPFX IS NULL OR @VSERVSTATUSID <> 10
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20408 'Service not found or inactive'
        RETURN 1
    END

    SELECT @VBOOKCOUNT = COUNT(*)
    FROM dbo.CMS_BOOKING B HOLDLOCK
    JOIN dbo.CMS_STATUS ST ON ST.STATUSID = B.STATUSID
    WHERE B.CUSTOMERID = @PCUSTOMERID AND B.SERVICEID = @PSERVICEID
      AND B.SERVICEDATE = CONVERT(DATETIME, CONVERT(CHAR(8), @PSERVICEDATE, 112))
      AND ST.STATUSCODE <> 'CAN'
    IF @VBOOKCOUNT > 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20409 'An active booking already exists for this service and date'
        RETURN 1
    END

    IF EXISTS (
        SELECT 1
        FROM #BOOKREQ R
        LEFT JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
        LEFT JOIN dbo.CMS_DAYSLOT DS ON DS.DAYSLOTID = DM.DAYSLOTID
        LEFT JOIN dbo.CMS_MENUITEM MI ON MI.MENUITEMID = DM.MENUITEMID
        LEFT JOIN dbo.CMS_STATUS AST ON AST.STATUSID = DS.APPRSTATUSID
        LEFT JOIN dbo.CMS_STATUS DST ON DST.STATUSID = DS.STATUSID
        LEFT JOIN dbo.CMS_STATUS DMST ON DMST.STATUSID = DM.STATUSID
        LEFT JOIN dbo.CMS_STATUS MST ON MST.STATUSID = MI.STATUSID
        WHERE DM.DAYMENUID IS NULL OR AST.STATUSCODE <> 'APR'
           OR DS.SERVICEID <> @PSERVICEID
           OR DS.SERVICEDATE <> CONVERT(DATETIME, CONVERT(CHAR(8), @PSERVICEDATE, 112))
           OR DST.STATUSCODE <> 'ACT' OR MST.STATUSCODE <> 'ACT' OR DMST.STATUSCODE <> 'ACT'
           OR DATEADD(mi, 330, GETUTCDATE()) > DM.BOOKUNTIL
           OR (@PBOOKTYPECODE = 'PB' AND (DM.ISPREBOOK <> 1 OR R.QTY > DM.MAXQTY))
           OR (@PBOOKTYPECODE = 'KS' AND (DM.ISKIOSK <> 1 OR R.QTY > DM.MAXQTY))
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20410 'One or more booking items are invalid, inactive, unavailable or outside the booking window'
        RETURN 1
    END

    SELECT @VLOCKCOUNT = COUNT(*)
    FROM dbo.CMS_DAYMENU DM HOLDLOCK
    JOIN #BOOKREQ R ON R.DAYMENUID = DM.DAYMENUID

    IF EXISTS (
        SELECT 1
        FROM (SELECT DAYMENUID, SUM(QTY) AS REQQTY FROM #BOOKREQ GROUP BY DAYMENUID) R
        JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
        WHERE DM.AVAILQTY IS NOT NULL AND R.REQQTY + (
            SELECT COALESCE(SUM(BI.QTY), 0)
            FROM dbo.CMS_BOOKITEM BI
            JOIN dbo.CMS_BOOKING B ON B.BOOKID = BI.BOOKID
            JOIN dbo.CMS_STATUS ST ON ST.STATUSID = B.STATUSID
            WHERE BI.DAYMENUID = R.DAYMENUID AND ST.STATUSCODE IN ('CRT','SRV','NOS')
        ) > DM.AVAILQTY
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20411 'One or more items have insufficient available capacity'
        RETURN 1
    END

    IF EXISTS (
        SELECT 1 FROM #BOOKREQ R JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
        WHERE NOT EXISTS (
            SELECT 1 FROM dbo.CMS_ITEMPRICE IP
            JOIN dbo.CMS_STATUS IPS ON IPS.STATUSID = IP.STATUSID
            JOIN dbo.CMS_ITMPRICDT IPD ON IPD.ITEMPRICEID = IP.ITEMPRICEID
            JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = IPD.CTYPEID
            WHERE IP.MENUITEMID = DM.MENUITEMID AND CT.CTYPECODE = @VCTYPECODE
              AND IP.EFFFROM <= @PSERVICEDATE AND IPS.STATUSCODE = 'ACT'
        )
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20600 'No active price is configured for one or more booking items'
        RETURN 1
    END

    INSERT INTO #BOOKPRICE (DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT)
    SELECT R.DAYMENUID, DM.MENUITEMID, R.QTY,
           COALESCE((SELECT IPD.PRICE
                     FROM dbo.CMS_ITEMPRICE IP
                     JOIN dbo.CMS_STATUS IPS ON IPS.STATUSID = IP.STATUSID
                     JOIN dbo.CMS_ITMPRICDT IPD ON IPD.ITEMPRICEID = IP.ITEMPRICEID
                     JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = IPD.CTYPEID
                     WHERE IP.MENUITEMID = DM.MENUITEMID AND CT.CTYPECODE = @VCTYPECODE
                       AND IPS.STATUSCODE = 'ACT'
                       AND IP.EFFFROM = (
                           SELECT MAX(IP2.EFFFROM)
                           FROM dbo.CMS_ITEMPRICE IP2
                           JOIN dbo.CMS_STATUS IPS2 ON IPS2.STATUSID = IP2.STATUSID
                           JOIN dbo.CMS_ITMPRICDT IPD2 ON IPD2.ITEMPRICEID = IP2.ITEMPRICEID
                           JOIN dbo.CMS_CUSTTYPE CT2 ON CT2.CTYPEID = IPD2.CTYPEID
                           WHERE IP2.MENUITEMID = DM.MENUITEMID AND CT2.CTYPECODE = @VCTYPECODE
                             AND IP2.EFFFROM <= @PSERVICEDATE AND IPS2.STATUSCODE = 'ACT'
                       )), 0),
           0
    FROM #BOOKREQ R JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20412 'Unable to calculate booking prices'
        RETURN 1
    END
    UPDATE #BOOKPRICE SET AMOUNT = QTY * RATE
    SELECT @VTOTALITEMS = COUNT(*), @VTOTALQTY = COALESCE(SUM(QTY),0),
           @VTOTALAMOUNT = COALESCE(SUM(AMOUNT),0)
    FROM #BOOKPRICE

    IF @VCTYPECODE IN ('CNT','VIS','CONTEMP','VISITOR')
    BEGIN
        SELECT @VWALLETID = W.WALLETID, @VWALLETBALANCE = W.BALANCE,
               @VWALLETRESERVED = W.RESERVEDAMT
        FROM dbo.CMS_WALLET W HOLDLOCK
        JOIN dbo.CMS_STATUS ST ON ST.STATUSID = W.STATUSID
        WHERE W.CUSTOMERID = @PCUSTOMERID AND ST.STATUSCODE = 'ACT'
        IF @VWALLETID IS NULL
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20413 'Active wallet not found for customer'
            RETURN 1
        END
        IF @VTOTALAMOUNT > (@VWALLETBALANCE - @VWALLETRESERVED)
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20414 'Insufficient available wallet balance to place booking'
            RETURN 1
        END
        UPDATE dbo.CMS_WALLET SET BALANCE = BALANCE - @VTOTALAMOUNT WHERE WALLETID = @VWALLETID
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20415 'Unable to debit customer wallet'
            RETURN 1
        END
    END

    SELECT @VLASTNO = LASTNO
    FROM dbo.CMS_BOOKCTR HOLDLOCK
    WHERE BOOKTYPEID = @VBOOKTYPEID AND SERVICEID = @PSERVICEID
    IF @VLASTNO IS NULL
    BEGIN
        INSERT INTO dbo.CMS_BOOKCTR (BOOKTYPEID, SERVICEID, LASTNO)
        VALUES (@VBOOKTYPEID, @PSERVICEID, 0)
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20416 'Unable to initialize booking number counter'
            RETURN 1
        END
        SELECT @VLASTNO = 0
    END
    SELECT @VBOOKSEQ = @VLASTNO + 1
    UPDATE dbo.CMS_BOOKCTR SET LASTNO = @VBOOKSEQ
    WHERE BOOKTYPEID = @VBOOKTYPEID AND SERVICEID = @PSERVICEID
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20417 'Unable to update booking number counter'
        RETURN 1
    END

    SELECT @VBOOKNO = @PBOOKTYPECODE + '-' + CONVERT(VARCHAR(10), @PSERVICEID) + '-' +
        CASE WHEN @VBOOKSEQ < 1000 THEN RIGHT('000' + CONVERT(VARCHAR(20), @VBOOKSEQ), 3)
             ELSE CONVERT(VARCHAR(20), @VBOOKSEQ) END
    INSERT INTO dbo.CMS_BOOKING
        (BOOKNO, BOOKTYPEID, CUSTOMERID, SERVICEID, SERVICEDATE, STATUSID,
         BOOKSEQNO, TOTALITEMS, TOTALQTY, TOTALAMOUNT, BOOKEDBY, BOOKEDAT, REMARKS, CREATEDBY)
    VALUES
        (@VBOOKNO, @VBOOKTYPEID, @PCUSTOMERID, @PSERVICEID,
         CONVERT(DATETIME, CONVERT(CHAR(8), @PSERVICEDATE, 112)), 30,
         @VBOOKSEQ, @VTOTALITEMS, @VTOTALQTY, @VTOTALAMOUNT,
         @PBOOKEDBY, GETDATE(), @PREMARKS, @PBOOKEDBY)
    SELECT @VERR = @@error, @VBOOKID = @@identity
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20418 'Unable to create booking header'
        RETURN 1
    END

    INSERT INTO dbo.CMS_BOOKITEM (BOOKID, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT, STATUSID)
    SELECT @VBOOKID, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT, 30 FROM #BOOKPRICE
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20419 'Unable to create booking items'
        RETURN 1
    END

    IF @VCTYPECODE IN ('CNT','VIS','CONTEMP','VISITOR')
    BEGIN
        EXEC @VRC = dbo.CMSGENAUTO 'CMS_WALLETTRAN', 'REFNO', @VAUTOREFNO OUTPUT
        IF @VRC <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RETURN 1
        END
        INSERT INTO dbo.CMS_WALLETTRAN
            (WALLETID, BOOKID, TRANSTYPE, SOURCECODE, AMOUNT, BALBEFORE, BALAFTER,
             PAYMENTMETHOD, REFNO, STATUSID, CREATEDBY, REMARKS)
        VALUES
            (@VWALLETID, @VBOOKID, 'DEBIT', 'BOOKING', @VTOTALAMOUNT,
             @VWALLETBALANCE, @VWALLETBALANCE - @VTOTALAMOUNT,
             'WALLET', @VAUTOREFNO, 44, @PBOOKEDBY, 'Pre-booking #' + @VBOOKNO)
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20420 'Unable to record wallet transaction'
            RETURN 1
        END
    END

    IF @PBOOKTYPECODE = 'PB'
    BEGIN
        INSERT INTO dbo.CMS_PBACTIVE (CUSTOMERID, SERVICEID, SERVICEDATE, BOOKID)
        VALUES (@PCUSTOMERID, @PSERVICEID,
                CONVERT(DATETIME, CONVERT(CHAR(8), @PSERVICEDATE, 112)), @VBOOKID)
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20421 'An active pre-booking already exists for this customer and service date'
            RETURN 1
        END
    END

    COMMIT TRANSACTION
    SELECT @VBOOKID AS BOOKID, @VBOOKNO AS BOOKNO
    RETURN 0
END
GO

IF OBJECT_ID('dbo.CMSADDBOOKWEEKLY') IS NOT NULL DROP PROCEDURE dbo.CMSADDBOOKWEEKLY
GO
CREATE PROCEDURE dbo.CMSADDBOOKWEEKLY
    @PBOOKTYPECODE VARCHAR(10),
    @PCUSTOMERID   INT,
    @PBOOKINGSJSON VARCHAR(8000),
    @PBOOKEDBY     INT,
    @PREMARKS      VARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @VBOOKTYPEID INT, @VBOOKTYPESTATUSID INT, @VCTYPECODE VARCHAR(20), @VCUSTSTATUSID INT
    DECLARE @VITEMCOUNT INT, @VDISTINCTCOUNT INT, @VEXISTINGCOUNT INT
    DECLARE @VCAPACITY_EXCEEDED INT, @VTOTALWEEKAMOUNT DECIMAL(12,2)
    DECLARE @VWALLETID INT, @VWALLETBALANCE DECIMAL(12,2), @VWALLETRESERVED DECIMAL(12,2)
    DECLARE @VRUNNINGBAL DECIMAL(12,2), @VSERVICEID INT, @VSERVICEDATE DATETIME
    DECLARE @VGROUPNO INT, @VBOOKSEQ BIGINT, @VLASTNO BIGINT, @VSERVPFX VARCHAR(5)
    DECLARE @VBOOKID INT, @VBOOKNO VARCHAR(35), @VDAYITEMS INT, @VDAYQTY INT
    DECLARE @VDAYAMOUNT DECIMAL(12,2), @VAUTOREFNO VARCHAR(80), @VRC INT, @VERR INT, @VLOCKCOUNT INT

    -- Nested JSON parser state
    DECLARE @VTOTALLEN INT, @VI INT, @VDEPTH INT, @VINQUOTE TINYINT, @VESCAPE TINYINT
    DECLARE @VCH CHAR(1), @VDAYSTART INT, @VDAYEND INT, @VDAYOBJ VARCHAR(8000), @VDAYHDR VARCHAR(8000)
    DECLARE @VITEMSKEYPOS INT, @VARRSTART INT, @VARREND INT, @VBRACKETDEPTH INT, @VJ INT, @VDAYLEN INT
    DECLARE @VITEMSSTR VARCHAR(8000), @VITEMOPEN INT, @VITEMCLOSE INT, @VITEMOBJ VARCHAR(8000)
    DECLARE @VHDRLEN INT, @VPOS INT, @VTOKEN VARCHAR(40), @VDATESTR VARCHAR(20), @VYYYYMMDD CHAR(8)
    DECLARE @VDAYSERVICEID INT, @VDAYSERVDATE DATETIME, @VDAYMENUID INT, @VQTY INT
    DECLARE @VITEMLEN INT, @VITEMNO INT

    IF @PBOOKTYPECODE IS NULL OR @PBOOKTYPECODE NOT IN ('PB','KS') SET @PBOOKTYPECODE = 'PB'
    IF @PCUSTOMERID IS NULL OR @PBOOKEDBY IS NULL
    BEGIN
        RAISERROR 20450 'Customer and booking user are required'
        RETURN 1
    END
    IF @PBOOKINGSJSON IS NULL OR LTRIM(RTRIM(@PBOOKINGSJSON)) = '' OR CHARINDEX('{', @PBOOKINGSJSON) = 0
    BEGIN
        RAISERROR 20451 'At least one day booking must be provided in PBOOKINGSJSON'
        RETURN 1
    END

    CREATE TABLE #WEEKREQ (
        GROUPNO INT NOT NULL, ITEMNO INT NOT NULL, SERVICEDATE DATETIME NULL,
        SERVICEID INT NULL, DAYMENUID INT NULL, QTY INT NULL
    )

    -- Parse nested JSON array: [{"SERVICEDATE":"YYYY-MM-DD","SERVICEID":1,"ITEMS":[{"DAYMENUID":10,"QTY":1}]}, ...]
    SELECT @VTOTALLEN = DATALENGTH(@PBOOKINGSJSON)
    SELECT @VI = 1, @VDEPTH = 0, @VINQUOTE = 0, @VESCAPE = 0, @VDAYSTART = 0, @VGROUPNO = 0

    WHILE @VI <= @VTOTALLEN
    BEGIN
        SELECT @VCH = SUBSTRING(@PBOOKINGSJSON, @VI, 1)

        IF @VESCAPE = 1
        BEGIN
            SELECT @VESCAPE = 0
        END
        ELSE IF @VINQUOTE = 1
        BEGIN
            IF @VCH = '\' SELECT @VESCAPE = 1
            ELSE IF @VCH = '"' SELECT @VINQUOTE = 0
        END
        ELSE
        BEGIN
            IF @VCH = '"'
            BEGIN
                SELECT @VINQUOTE = 1
            END
            ELSE IF @VCH = '{'
            BEGIN
                IF @VDEPTH = 0 SELECT @VDAYSTART = @VI
                SELECT @VDEPTH = @VDEPTH + 1
            END
            ELSE IF @VCH = '}'
            BEGIN
                SELECT @VDEPTH = @VDEPTH - 1
                IF @VDEPTH < 0
                BEGIN
                    DROP TABLE #WEEKREQ
                    RAISERROR 20452 'Malformed JSON braces in PBOOKINGSJSON'
                    RETURN 1
                END
                IF @VDEPTH = 0 AND @VDAYSTART > 0
                BEGIN
                    SELECT @VDAYEND = @VI
                    SELECT @VDAYOBJ = SUBSTRING(@PBOOKINGSJSON, @VDAYSTART + 1, @VDAYEND - @VDAYSTART - 1)
                    SELECT @VDAYLEN = DATALENGTH(@VDAYOBJ)
                    SELECT @VGROUPNO = @VGROUPNO + 1
                    SELECT @VDAYSTART = 0

                    -- Locate ITEMS [...] array inside @VDAYOBJ
                    SELECT @VITEMSKEYPOS = CHARINDEX('ITEMS', UPPER(@VDAYOBJ))
                    IF @VITEMSKEYPOS = 0
                    BEGIN
                        DROP TABLE #WEEKREQ
                        RAISERROR 20452 'Weekly booking entry is missing ITEMS array'
                        RETURN 1
                    END

                    SELECT @VARRSTART = CHARINDEX('[', @VDAYOBJ, @VITEMSKEYPOS)
                    IF @VARRSTART = 0
                    BEGIN
                        DROP TABLE #WEEKREQ
                        RAISERROR 20452 'Malformed ITEMS array in PBOOKINGSJSON'
                        RETURN 1
                    END

                    SELECT @VJ = @VARRSTART, @VBRACKETDEPTH = 0, @VARREND = 0
                    WHILE @VJ <= @VDAYLEN
                    BEGIN
                        SELECT @VCH = SUBSTRING(@VDAYOBJ, @VJ, 1)
                        IF @VCH = '[' SELECT @VBRACKETDEPTH = @VBRACKETDEPTH + 1
                        ELSE IF @VCH = ']'
                        BEGIN
                            SELECT @VBRACKETDEPTH = @VBRACKETDEPTH - 1
                            IF @VBRACKETDEPTH = 0
                            BEGIN
                                SELECT @VARREND = @VJ
                                BREAK
                            END
                        END
                        SELECT @VJ = @VJ + 1
                    END

                    IF @VARREND = 0 OR @VARREND <= @VARRSTART
                    BEGIN
                        DROP TABLE #WEEKREQ
                        RAISERROR 20452 'Unclosed ITEMS array in PBOOKINGSJSON'
                        RETURN 1
                    END

                    SELECT @VITEMSSTR = SUBSTRING(@VDAYOBJ, @VARRSTART + 1, @VARREND - @VARRSTART - 1)
                    SELECT @VDAYHDR   = STUFF(@VDAYOBJ, @VARRSTART, @VARREND - @VARRSTART + 1, '')
                    SELECT @VHDRLEN   = DATALENGTH(@VDAYHDR)
                    SELECT @VDAYSERVDATE = NULL, @VDAYSERVICEID = NULL

                    -- Extract SERVICEDATE from @VDAYHDR
                    IF CHARINDEX('SERVICEDATE', UPPER(@VDAYHDR)) > 0
                    BEGIN
                        SELECT @VPOS = CHARINDEX('SERVICEDATE', UPPER(@VDAYHDR)) + 11
                        WHILE @VPOS <= @VHDRLEN AND SUBSTRING(@VDAYHDR, @VPOS, 1) IN ('"', ':', ' ', CHAR(9))
                            SELECT @VPOS = @VPOS + 1

                        SELECT @VTOKEN = NULL
                        WHILE @VPOS <= @VHDRLEN
                        BEGIN
                            SELECT @VCH = SUBSTRING(@VDAYHDR, @VPOS, 1)
                            IF @VCH IN ('"', ',', ' ', CHAR(9), CHAR(10), CHAR(13))
                                BREAK
                            SELECT @VTOKEN = COALESCE(@VTOKEN, '') + @VCH
                            SELECT @VPOS = @VPOS + 1
                        END

                        SELECT @VTOKEN = LTRIM(RTRIM(COALESCE(@VTOKEN, '')))
                        SELECT @VDATESTR = LEFT(@VTOKEN, 10)
                        IF DATALENGTH(@VDATESTR) = 10
                           AND PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]', @VDATESTR) = 1
                        BEGIN
                            SELECT @VYYYYMMDD = SUBSTRING(@VDATESTR, 1, 4) + SUBSTRING(@VDATESTR, 6, 2) + SUBSTRING(@VDATESTR, 9, 2)
                            SELECT @VDAYSERVDATE = CONVERT(DATETIME, @VYYYYMMDD, 112)
                        END
                    END

                    -- Extract SERVICEID from @VDAYHDR
                    IF CHARINDEX('SERVICEID', UPPER(@VDAYHDR)) > 0
                    BEGIN
                        SELECT @VPOS = CHARINDEX('SERVICEID', UPPER(@VDAYHDR)) + 9
                        WHILE @VPOS <= @VHDRLEN AND SUBSTRING(@VDAYHDR, @VPOS, 1) IN ('"', ':', ' ', CHAR(9))
                            SELECT @VPOS = @VPOS + 1

                        SELECT @VTOKEN = NULL
                        WHILE @VPOS <= @VHDRLEN
                        BEGIN
                            SELECT @VCH = SUBSTRING(@VDAYHDR, @VPOS, 1)
                            IF @VCH IN (',', ' ', CHAR(9), CHAR(10), CHAR(13))
                                BREAK
                            IF @VCH <> '"'
                                SELECT @VTOKEN = COALESCE(@VTOKEN, '') + @VCH
                            SELECT @VPOS = @VPOS + 1
                        END

                        SELECT @VTOKEN = LTRIM(RTRIM(COALESCE(@VTOKEN, '')))
                        IF @VTOKEN <> '' AND PATINDEX('%[^0-9]%', @VTOKEN) = 0
                            SELECT @VDAYSERVICEID = CONVERT(INT, @VTOKEN)
                    END

                    IF @VDAYSERVDATE IS NULL OR @VDAYSERVICEID IS NULL OR @VDAYSERVICEID <= 0
                    BEGIN
                        DROP TABLE #WEEKREQ
                        RAISERROR 20452 'Weekly booking entry has missing or invalid SERVICEDATE or SERVICEID'
                        RETURN 1
                    END

                    -- Parse items inside @VITEMSSTR
                    SELECT @VITEMNO = 0
                    WHILE CHARINDEX('{', @VITEMSSTR) > 0
                    BEGIN
                        SELECT @VITEMOPEN  = CHARINDEX('{', @VITEMSSTR)
                        SELECT @VITEMCLOSE = CHARINDEX('}', @VITEMSSTR)
                        IF @VITEMCLOSE = 0 OR @VITEMCLOSE <= @VITEMOPEN
                        BEGIN
                            DROP TABLE #WEEKREQ
                            RAISERROR 20452 'Malformed item object in PBOOKINGSJSON'
                            RETURN 1
                        END

                        SELECT @VITEMOBJ = SUBSTRING(@VITEMSSTR, @VITEMOPEN + 1, @VITEMCLOSE - @VITEMOPEN - 1)
                        SELECT @VITEMLEN = DATALENGTH(@VITEMOBJ)
                        SELECT @VDAYMENUID = NULL, @VQTY = NULL

                        IF CHARINDEX('DAYMENUID', UPPER(@VITEMOBJ)) > 0
                        BEGIN
                            SELECT @VPOS = CHARINDEX('DAYMENUID', UPPER(@VITEMOBJ)) + 9
                            WHILE @VPOS <= @VITEMLEN AND SUBSTRING(@VITEMOBJ, @VPOS, 1) IN ('"', ':', ' ', CHAR(9))
                                SELECT @VPOS = @VPOS + 1

                            SELECT @VTOKEN = NULL
                            WHILE @VPOS <= @VITEMLEN
                            BEGIN
                                SELECT @VCH = SUBSTRING(@VITEMOBJ, @VPOS, 1)
                                IF @VCH IN (',', ' ', CHAR(9), CHAR(10), CHAR(13))
                                    BREAK
                                IF @VCH <> '"'
                                    SELECT @VTOKEN = COALESCE(@VTOKEN, '') + @VCH
                                SELECT @VPOS = @VPOS + 1
                            END

                            SELECT @VTOKEN = LTRIM(RTRIM(COALESCE(@VTOKEN, '')))
                            IF @VTOKEN <> '' AND PATINDEX('%[^0-9]%', @VTOKEN) = 0
                                SELECT @VDAYMENUID = CONVERT(INT, @VTOKEN)
                        END

                        IF CHARINDEX('QTY', UPPER(@VITEMOBJ)) > 0
                        BEGIN
                            SELECT @VPOS = CHARINDEX('QTY', UPPER(@VITEMOBJ)) + 3
                            WHILE @VPOS <= @VITEMLEN AND SUBSTRING(@VITEMOBJ, @VPOS, 1) IN ('"', ':', ' ', CHAR(9))
                                SELECT @VPOS = @VPOS + 1

                            SELECT @VTOKEN = NULL
                            WHILE @VPOS <= @VITEMLEN
                            BEGIN
                                SELECT @VCH = SUBSTRING(@VITEMOBJ, @VPOS, 1)
                                IF @VCH IN (',', ' ', CHAR(9), CHAR(10), CHAR(13))
                                    BREAK
                                IF @VCH <> '"'
                                    SELECT @VTOKEN = COALESCE(@VTOKEN, '') + @VCH
                                SELECT @VPOS = @VPOS + 1
                            END

                            SELECT @VTOKEN = LTRIM(RTRIM(COALESCE(@VTOKEN, '')))
                            IF @VTOKEN <> '' AND PATINDEX('%[^0-9]%', @VTOKEN) = 0
                                SELECT @VQTY = CONVERT(INT, @VTOKEN)
                        END

                        IF @VDAYMENUID IS NULL OR @VDAYMENUID <= 0 OR @VQTY IS NULL OR @VQTY < 1
                        BEGIN
                            DROP TABLE #WEEKREQ
                            RAISERROR 20452 'Weekly booking items contain invalid DAYMENUID or QTY'
                            RETURN 1
                        END

                        SELECT @VITEMNO = @VITEMNO + 1
                        INSERT INTO #WEEKREQ (GROUPNO, ITEMNO, SERVICEDATE, SERVICEID, DAYMENUID, QTY)
                        VALUES (@VGROUPNO, @VITEMNO, @VDAYSERVDATE, @VDAYSERVICEID, @VDAYMENUID, @VQTY)

                        SELECT @VITEMSSTR = SUBSTRING(@VITEMSSTR, @VITEMCLOSE + 1, 8000)
                    END

                    IF @VITEMNO = 0
                    BEGIN
                        DROP TABLE #WEEKREQ
                        RAISERROR 20452 'Each weekly booking day must contain at least one item'
                        RETURN 1
                    END
                END
            END
        END

        SELECT @VI = @VI + 1
    END

    IF @VDEPTH <> 0
    BEGIN
        DROP TABLE #WEEKREQ
        RAISERROR 20452 'Unclosed JSON object in PBOOKINGSJSON'
        RETURN 1
    END

    SELECT @VITEMCOUNT = COUNT(*) FROM #WEEKREQ
    IF @VITEMCOUNT = 0
    BEGIN
        DROP TABLE #WEEKREQ
        RAISERROR 20451 'At least one day booking must be provided in PBOOKINGSJSON'
        RETURN 1
    END

    CREATE TABLE #WEEKDAYS (
        GROUPNO INT NOT NULL PRIMARY KEY,
        SERVICEID INT NOT NULL,
        SERVICEDATE DATETIME NOT NULL,
        ITEMCOUNT INT NOT NULL
    )
    INSERT INTO #WEEKDAYS (GROUPNO, SERVICEID, SERVICEDATE, ITEMCOUNT)
    SELECT GROUPNO, MIN(SERVICEID), MIN(SERVICEDATE), COUNT(*)
    FROM #WEEKREQ GROUP BY GROUPNO
    IF EXISTS (
        SELECT GROUPNO FROM #WEEKREQ GROUP BY GROUPNO
        HAVING MIN(SERVICEID) <> MAX(SERVICEID) OR MIN(SERVICEDATE) <> MAX(SERVICEDATE)
    )
    BEGIN
        RAISERROR 20453 'A weekly group contains more than one service or date'
        RETURN 1
    END
    IF EXISTS (SELECT 1 FROM #WEEKDAYS A JOIN #WEEKDAYS B
               ON A.GROUPNO < B.GROUPNO AND A.SERVICEID = B.SERVICEID AND A.SERVICEDATE = B.SERVICEDATE)
    BEGIN
        RAISERROR 20454 'Duplicate service and date entry in weekly request'
        RETURN 1
    END
    SELECT @VDISTINCTCOUNT = COUNT(*) FROM (SELECT GROUPNO, DAYMENUID FROM #WEEKREQ GROUP BY GROUPNO, DAYMENUID) D
    IF @VDISTINCTCOUNT <> @VITEMCOUNT
    BEGIN
        RAISERROR 20455 'Duplicate day menu items in a weekly booking group are not allowed'
        RETURN 1
    END

    CREATE TABLE #WEEKPRICE (
        GROUPNO INT NOT NULL, DAYMENUID INT NOT NULL, MENUITEMID INT NOT NULL,
        QTY INT NOT NULL, RATE DECIMAL(10,2) NOT NULL, AMOUNT DECIMAL(12,2) NOT NULL
    )
    CREATE TABLE #CREATEDBOOKINGS (BOOKID INT NOT NULL PRIMARY KEY)

    BEGIN TRANSACTION
    SELECT @VBOOKTYPEID = BOOKTYPEID, @VBOOKTYPESTATUSID = STATUSID
    FROM dbo.CMS_BOOKTYPE WHERE BOOKTYPECODE = @PBOOKTYPECODE
    IF @VBOOKTYPEID IS NULL OR @VBOOKTYPESTATUSID <> 10
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20456 'Booking type is missing or inactive'
        RETURN 1
    END
    SELECT @VCTYPECODE = CT.CTYPECODE, @VCUSTSTATUSID = C.STATUSID
    FROM dbo.CMS_CUSTOMER C JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = C.CTYPEID
    WHERE C.CUSTOMERID = @PCUSTOMERID
    IF @VCTYPECODE IS NULL OR @VCUSTSTATUSID <> 10
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20457 'Customer not found or inactive'
        RETURN 1
    END
    SELECT @VEXISTINGCOUNT = COUNT(*)
    FROM #WEEKDAYS D JOIN dbo.CMS_BOOKING B HOLDLOCK
      ON B.CUSTOMERID = @PCUSTOMERID AND B.SERVICEID = D.SERVICEID AND B.SERVICEDATE = D.SERVICEDATE
    JOIN dbo.CMS_STATUS ST ON ST.STATUSID = B.STATUSID
    WHERE ST.STATUSCODE <> 'CAN'
    IF @VEXISTINGCOUNT > 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20458 'An active booking already exists for one or more requested dates'
        RETURN 1
    END
    IF EXISTS (
        SELECT 1 FROM #WEEKREQ R
        LEFT JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
        LEFT JOIN dbo.CMS_DAYSLOT DS ON DS.DAYSLOTID = DM.DAYSLOTID
        LEFT JOIN dbo.CMS_MENUITEM MI ON MI.MENUITEMID = DM.MENUITEMID
        LEFT JOIN dbo.CMS_STATUS AST ON AST.STATUSID = DS.APPRSTATUSID
        LEFT JOIN dbo.CMS_STATUS DST ON DST.STATUSID = DS.STATUSID
        LEFT JOIN dbo.CMS_STATUS DMST ON DMST.STATUSID = DM.STATUSID
        LEFT JOIN dbo.CMS_STATUS MST ON MST.STATUSID = MI.STATUSID
        WHERE DM.DAYMENUID IS NULL OR AST.STATUSCODE <> 'APR'
           OR DS.SERVICEID <> R.SERVICEID OR DS.SERVICEDATE <> R.SERVICEDATE
           OR DST.STATUSCODE <> 'ACT' OR MST.STATUSCODE <> 'ACT' OR DMST.STATUSCODE <> 'ACT'
           OR DATEADD(mi, 330, GETUTCDATE()) > DM.BOOKUNTIL
           OR (@PBOOKTYPECODE = 'PB' AND (DM.ISPREBOOK <> 1 OR R.QTY > DM.MAXQTY))
           OR (@PBOOKTYPECODE = 'KS' AND (DM.ISKIOSK <> 1 OR R.QTY > DM.MAXQTY))
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20459 'One or more items are invalid, inactive, past cutoff or exceed MAXQTY'
        RETURN 1
    END
    SELECT @VLOCKCOUNT = COUNT(*)
    FROM dbo.CMS_DAYMENU DM HOLDLOCK JOIN #WEEKREQ R ON R.DAYMENUID = DM.DAYMENUID
    IF EXISTS (
        SELECT 1 FROM (SELECT DAYMENUID, SUM(QTY) AS REQQTY FROM #WEEKREQ GROUP BY DAYMENUID) R
        JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
        WHERE DM.AVAILQTY IS NOT NULL AND R.REQQTY + (
            SELECT COALESCE(SUM(BI.QTY),0) FROM dbo.CMS_BOOKITEM BI
            JOIN dbo.CMS_BOOKING B ON B.BOOKID = BI.BOOKID
            JOIN dbo.CMS_STATUS ST ON ST.STATUSID = B.STATUSID
            WHERE BI.DAYMENUID = R.DAYMENUID AND ST.STATUSCODE IN ('CRT','SRV','NOS')
        ) > DM.AVAILQTY
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20460 'One or more menu items have insufficient capacity'
        RETURN 1
    END

    IF EXISTS (
        SELECT 1 FROM #WEEKREQ R JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
        WHERE NOT EXISTS (
            SELECT 1 FROM dbo.CMS_ITEMPRICE IP
            JOIN dbo.CMS_STATUS IPS ON IPS.STATUSID = IP.STATUSID
            JOIN dbo.CMS_ITMPRICDT IPD ON IPD.ITEMPRICEID = IP.ITEMPRICEID
            JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = IPD.CTYPEID
            WHERE IP.MENUITEMID = DM.MENUITEMID AND CT.CTYPECODE IN (@VCTYPECODE, 'VIS')
              AND IP.EFFFROM <= R.SERVICEDATE AND IPS.STATUSCODE = 'ACT'
        )
    )
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20605 'No active price is configured for one or more weekly booking items'
        RETURN 1
    END

    INSERT INTO #WEEKPRICE (GROUPNO, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT)
    SELECT R.GROUPNO, R.DAYMENUID, DM.MENUITEMID, R.QTY,
           COALESCE(
               (SELECT IPD.PRICE FROM dbo.CMS_ITEMPRICE IP
                JOIN dbo.CMS_STATUS IPS ON IPS.STATUSID = IP.STATUSID
                JOIN dbo.CMS_ITMPRICDT IPD ON IPD.ITEMPRICEID = IP.ITEMPRICEID
                JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = IPD.CTYPEID
                WHERE IP.MENUITEMID = DM.MENUITEMID AND CT.CTYPECODE = @VCTYPECODE
                  AND IPS.STATUSCODE = 'ACT'
                  AND IP.EFFFROM = (
                      SELECT MAX(IP2.EFFFROM) FROM dbo.CMS_ITEMPRICE IP2
                      JOIN dbo.CMS_STATUS IPS2 ON IPS2.STATUSID = IP2.STATUSID
                      JOIN dbo.CMS_ITMPRICDT IPD2 ON IPD2.ITEMPRICEID = IP2.ITEMPRICEID
                      JOIN dbo.CMS_CUSTTYPE CT2 ON CT2.CTYPEID = IPD2.CTYPEID
                      WHERE IP2.MENUITEMID = DM.MENUITEMID AND CT2.CTYPECODE = @VCTYPECODE
                        AND IP2.EFFFROM <= R.SERVICEDATE AND IPS2.STATUSCODE = 'ACT'
                  )),
               (SELECT IPD.PRICE FROM dbo.CMS_ITEMPRICE IP
                JOIN dbo.CMS_STATUS IPS ON IPS.STATUSID = IP.STATUSID
                JOIN dbo.CMS_ITMPRICDT IPD ON IPD.ITEMPRICEID = IP.ITEMPRICEID
                JOIN dbo.CMS_CUSTTYPE CT ON CT.CTYPEID = IPD.CTYPEID
                WHERE IP.MENUITEMID = DM.MENUITEMID AND CT.CTYPECODE = 'VIS'
                  AND IPS.STATUSCODE = 'ACT'
                  AND IP.EFFFROM = (
                      SELECT MAX(IP2.EFFFROM) FROM dbo.CMS_ITEMPRICE IP2
                      JOIN dbo.CMS_STATUS IPS2 ON IPS2.STATUSID = IP2.STATUSID
                      JOIN dbo.CMS_ITMPRICDT IPD2 ON IPD2.ITEMPRICEID = IP2.ITEMPRICEID
                      JOIN dbo.CMS_CUSTTYPE CT2 ON CT2.CTYPEID = IPD2.CTYPEID
                      WHERE IP2.MENUITEMID = DM.MENUITEMID AND CT2.CTYPECODE = 'VIS'
                        AND IP2.EFFFROM <= R.SERVICEDATE AND IPS2.STATUSCODE = 'ACT'
                  )),
               0),
           0
    FROM #WEEKREQ R JOIN dbo.CMS_DAYMENU DM ON DM.DAYMENUID = R.DAYMENUID
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20461 'Unable to calculate weekly booking prices'
        RETURN 1
    END
    UPDATE #WEEKPRICE SET AMOUNT = QTY * RATE
    SELECT @VTOTALWEEKAMOUNT = COALESCE(SUM(AMOUNT),0) FROM #WEEKPRICE

    IF @VCTYPECODE IN ('CNT','CONTEMP','VIS','VISITOR')
    BEGIN
        SELECT @VWALLETID = W.WALLETID, @VWALLETBALANCE = W.BALANCE,
               @VWALLETRESERVED = W.RESERVEDAMT
        FROM dbo.CMS_WALLET W HOLDLOCK
        JOIN dbo.CMS_STATUS ST ON ST.STATUSID = W.STATUSID
        WHERE W.CUSTOMERID = @PCUSTOMERID AND ST.STATUSCODE = 'ACT'
        IF @VWALLETID IS NULL
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20462 'Active wallet not found for contractor or visitor'
            RETURN 1
        END
        IF @VTOTALWEEKAMOUNT > (@VWALLETBALANCE - @VWALLETRESERVED)
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20463 'Insufficient available wallet balance for weekly bookings'
            RETURN 1
        END
        UPDATE dbo.CMS_WALLET SET BALANCE = BALANCE - @VTOTALWEEKAMOUNT
        WHERE WALLETID = @VWALLETID
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20472 'Unable to debit wallet for weekly bookings'
            RETURN 1
        END
        SELECT @VRUNNINGBAL = @VWALLETBALANCE
    END

    SELECT @VGROUPNO = MIN(GROUPNO) FROM #WEEKDAYS
    WHILE @VGROUPNO IS NOT NULL
    BEGIN
        SELECT @VSERVICEID = SERVICEID, @VSERVICEDATE = SERVICEDATE
        FROM #WEEKDAYS WHERE GROUPNO = @VGROUPNO
        SELECT @VSERVPFX = UPPER(SUBSTRING(SERVCODE,1,2))
        FROM dbo.CMS_SERVICE WHERE SERVICEID = @VSERVICEID
        IF @VSERVPFX IS NULL SELECT @VSERVPFX = 'ME'

        SELECT @VLASTNO = NULL
        SELECT @VLASTNO = LASTNO FROM dbo.CMS_BOOKCTR HOLDLOCK
        WHERE BOOKTYPEID = @VBOOKTYPEID AND SERVICEID = @VSERVICEID
        IF @VLASTNO IS NULL
        BEGIN
            INSERT INTO dbo.CMS_BOOKCTR (BOOKTYPEID, SERVICEID, LASTNO)
            VALUES (@VBOOKTYPEID, @VSERVICEID, 0)
            SELECT @VERR = @@error
            IF @VERR <> 0
            BEGIN
                ROLLBACK TRANSACTION
                RAISERROR 20465 'Unable to initialize weekly booking counter'
                RETURN 1
            END
            SELECT @VLASTNO = 0
        END
        SELECT @VBOOKSEQ = @VLASTNO + 1
        UPDATE dbo.CMS_BOOKCTR SET LASTNO = @VBOOKSEQ
        WHERE BOOKTYPEID = @VBOOKTYPEID AND SERVICEID = @VSERVICEID
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20466 'Unable to update weekly booking counter'
            RETURN 1
        END
        SELECT @VBOOKNO = @PBOOKTYPECODE + '-' + CONVERT(VARCHAR(10), @VSERVICEID) + '-' +
            CASE WHEN @VBOOKSEQ < 1000 THEN RIGHT('000' + CONVERT(VARCHAR(20), @VBOOKSEQ), 3)
                 ELSE CONVERT(VARCHAR(20), @VBOOKSEQ) END
        SELECT @VDAYITEMS = COUNT(*), @VDAYQTY = COALESCE(SUM(QTY),0),
               @VDAYAMOUNT = COALESCE(SUM(AMOUNT),0)
        FROM #WEEKPRICE WHERE GROUPNO = @VGROUPNO

        INSERT INTO dbo.CMS_BOOKING
            (BOOKNO, BOOKTYPEID, CUSTOMERID, SERVICEID, SERVICEDATE, STATUSID,
             BOOKSEQNO, TOTALITEMS, TOTALQTY, TOTALAMOUNT, BOOKEDBY, BOOKEDAT, REMARKS, CREATEDBY)
        VALUES (@VBOOKNO, @VBOOKTYPEID, @PCUSTOMERID, @VSERVICEID, @VSERVICEDATE, 30,
                @VBOOKSEQ, @VDAYITEMS, @VDAYQTY, @VDAYAMOUNT, @PBOOKEDBY, GETDATE(), @PREMARKS, @PBOOKEDBY)
        SELECT @VERR = @@error, @VBOOKID = @@identity
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20467 'Unable to create a weekly booking header'
            RETURN 1
        END
        INSERT INTO dbo.CMS_BOOKITEM (BOOKID, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT, STATUSID)
        SELECT @VBOOKID, DAYMENUID, MENUITEMID, QTY, RATE, AMOUNT, 30
        FROM #WEEKPRICE WHERE GROUPNO = @VGROUPNO
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20468 'Unable to create weekly booking items'
            RETURN 1
        END
        INSERT INTO #CREATEDBOOKINGS (BOOKID) VALUES (@VBOOKID)
        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20473 'Unable to record created weekly booking'
            RETURN 1
        END
        IF @PBOOKTYPECODE = 'PB'
        BEGIN
            INSERT INTO dbo.CMS_PBACTIVE (CUSTOMERID, SERVICEID, SERVICEDATE, BOOKID)
            VALUES (@PCUSTOMERID, @VSERVICEID, @VSERVICEDATE, @VBOOKID)
            SELECT @VERR = @@error
            IF @VERR <> 0
            BEGIN
                ROLLBACK TRANSACTION
                RAISERROR 20469 'An active weekly pre-booking already exists'
                RETURN 1
            END
        END
        IF @VCTYPECODE IN ('CNT','CONTEMP','VIS','VISITOR') AND @VDAYAMOUNT > 0
        BEGIN
            EXEC @VRC = dbo.CMSGENAUTO 'CMS_WALLETTRAN', 'REFNO', @VAUTOREFNO OUTPUT
            IF @VRC <> 0
            BEGIN
                ROLLBACK TRANSACTION
                RETURN 1
            END
            INSERT INTO dbo.CMS_WALLETTRAN
                (WALLETID, BOOKID, TRANSTYPE, SOURCECODE, AMOUNT, BALBEFORE, BALAFTER,
                 PAYMENTMETHOD, REFNO, STATUSID, CREATEDBY, REMARKS)
            VALUES (@VWALLETID, @VBOOKID, 'DEBIT', 'BOOKING', @VDAYAMOUNT,
                    @VRUNNINGBAL, @VRUNNINGBAL - @VDAYAMOUNT, 'WALLET', @VAUTOREFNO,
                    44, @PBOOKEDBY, 'Weekly Pass Pre-booking #' + @VBOOKNO)
            SELECT @VERR = @@error
            IF @VERR <> 0
            BEGIN
                ROLLBACK TRANSACTION
                RAISERROR 20470 'Unable to record weekly wallet transaction'
                RETURN 1
            END
            SELECT @VRUNNINGBAL = @VRUNNINGBAL - @VDAYAMOUNT
        END
        SELECT @VGROUPNO = MIN(GROUPNO) FROM #WEEKDAYS WHERE GROUPNO > @VGROUPNO
    END

    COMMIT TRANSACTION
    SELECT B.BOOKID, B.BOOKNO, B.SERVICEID, S.SERVNAME, B.SERVICEDATE,
           B.TOTALITEMS, B.TOTALQTY, B.TOTALAMOUNT, ST.STATUSNAME AS STATUS
    FROM dbo.CMS_BOOKING B JOIN dbo.CMS_SERVICE S ON S.SERVICEID = B.SERVICEID
    JOIN dbo.CMS_STATUS ST ON ST.STATUSID = B.STATUSID
    JOIN #CREATEDBOOKINGS C ON C.BOOKID = B.BOOKID
    ORDER BY B.SERVICEDATE, S.SERVNAME
    RETURN 0
END
GO
