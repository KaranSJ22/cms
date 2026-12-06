USE CMS_DB
GO

IF OBJECT_ID('dbo.CMSAPPLYMENUTEMPLATE') IS NOT NULL DROP PROCEDURE dbo.CMSAPPLYMENUTEMPLATE
GO
CREATE PROCEDURE dbo.CMSAPPLYMENUTEMPLATE
    @PCANTEENID   INT,
    @PSERVICEID   INT,
    @PSTARTDATE   DATETIME,
    @PCONFIGJSON  VARCHAR(8000),
    @PUSERID      INT
AS
BEGIN
    SET NOCOUNT ON

    IF @PCANTEENID IS NULL OR @PSERVICEID IS NULL OR @PSTARTDATE IS NULL
    BEGIN
        RAISERROR 20769 'Canteen, Service, and Start Date are required'
        RETURN 1
    END

    CREATE TABLE #TMP_TEMPLATE_RESULTS (
        SERVICEDATE   VARCHAR(10),
        SERVDATE      VARCHAR(10),
        DAYSLOTID     INT NULL,
        SLOTNO        VARCHAR(20) NULL,
        ISNEWSLOT     INT,
        ITEMCOUNT     INT,
        TIMINGUPDATED INT,
        SKIPPED       INT,
        REASON        VARCHAR(255) NULL
    )

    -- Return temp table results
    SELECT * FROM #TMP_TEMPLATE_RESULTS
    DROP TABLE #TMP_TEMPLATE_RESULTS
    RETURN 0
END
GO
IF OBJECT_ID('dbo.CMSBULKCREATEMENUFORWEEK') IS NOT NULL DROP PROCEDURE dbo.CMSBULKCREATEMENUFORWEEK
GO
CREATE PROCEDURE dbo.CMSBULKCREATEMENUFORWEEK
    @PCANTEENID         INT,
    @PSERVICEID         INT,
    @PSTARTDATE         DATETIME,
    @PSTARTTIME         VARCHAR(10),
    @PENDTIME           VARCHAR(10),
    @PDAYSJSON          VARCHAR(8000),
    @PUSERID            INT,
    @PTARGETAPPRSTATUS  INT,
    @PACTION            VARCHAR(20)
AS
BEGIN
    SET NOCOUNT ON

    IF @PCANTEENID IS NULL OR @PSERVICEID IS NULL OR @PSTARTDATE IS NULL
    BEGIN
        RAISERROR 20770 'Canteen, Service, and Start Date are required'
        RETURN 1
    END

    CREATE TABLE #TMP_BULK_RESULTS (
        date          VARCHAR(10),
        daySlotId     INT NULL,
        slotNo        VARCHAR(20) NULL,
        isNewSlot     INT,
        itemsInserted INT,
        timingUpdated INT,
        skipped       INT,
        reason        VARCHAR(255) NULL,
        statusId      INT NULL,
        action        VARCHAR(20)
    )

    DECLARE @DaySubStr VARCHAR(8000), @CurDayObj VARCHAR(8000), @CurDayHead VARCHAR(8000)
    DECLARE @ItemsSubStr VARCHAR(8000), @ItemSub VARCHAR(8000), @CurItemObj VARCHAR(8000)
    DECLARE @DayIndex INT, @OverrideHoliday INT
    DECLARE @DayStartTime VARCHAR(10), @DayEndTime VARCHAR(10)
    DECLARE @ServDate DATETIME, @ServDateStr VARCHAR(10)
    DECLARE @HolidayId INT, @HolidayName VARCHAR(100)
    DECLARE @DaySlotId INT, @SlotNo VARCHAR(20)
    DECLARE @ExistingStart VARCHAR(10), @ExistingEnd VARCHAR(10)
    DECLARE @ExistingStatusId INT, @ExistingApprStatusId INT
    DECLARE @HasBookings INT, @IsLocked INT, @TimingUpdated INT, @IsNewSlot INT
    DECLARE @ItemCount INT, @ChangeReason VARCHAR(100)
    DECLARE @DMenuNo VARCHAR(20), @SlothistId INT
    DECLARE @DayStart INT, @DayEnd INT, @ScanPos INT, @Depth INT, @NextOpen INT, @NextClose INT
    DECLARE @ItemsKeyPos INT, @ArrStart INT, @ArrEnd INT
    DECLARE @ItemStart INT, @ItemEnd INT
    DECLARE @Pos INT, @ValStr VARCHAR(50)
    DECLARE @IId INT, @IBase TINYINT, @ISpecial TINYINT, @IPrebook TINYINT, @IKiosk TINYINT
    DECLARE @IAvail INT, @IMax INT
    DECLARE @IBook DATETIME, @ICancel DATETIME, @DefaultCutoff DATETIME
    DECLARE @VERR INT

    SELECT @DaySubStr = @PDAYSJSON

    BEGIN TRANSACTION

    WHILE CHARINDEX('{', @DaySubStr) > 0
    BEGIN
        -- Isolate one {...} day object using brace depth (independent of key order or whitespace)
        SELECT @DayStart = CHARINDEX('{', @DaySubStr)
        SELECT @ScanPos = @DayStart + 1, @Depth = 1, @DayEnd = 0
        WHILE @Depth > 0
        BEGIN
            SELECT @NextOpen  = CHARINDEX('{', @DaySubStr, @ScanPos)
            SELECT @NextClose = CHARINDEX('}', @DaySubStr, @ScanPos)
            IF @NextClose = 0 BREAK
            IF @NextOpen > 0 AND @NextOpen < @NextClose
                SELECT @Depth = @Depth + 1, @ScanPos = @NextOpen + 1
            ELSE
            BEGIN
                SELECT @Depth = @Depth - 1, @ScanPos = @NextClose + 1
                IF @Depth = 0 SELECT @DayEnd = @NextClose
            END
        END
        IF @DayEnd = 0 BREAK

        SELECT @CurDayObj = SUBSTRING(@DaySubStr, @DayStart, @DayEnd - @DayStart + 1)

        -- Split ITEMS [...] array out of @CurDayObj so day-level fields live strictly in @CurDayHead
        SELECT @ItemsSubStr = '', @CurDayHead = @CurDayObj
        SELECT @ItemsKeyPos = CHARINDEX('ITEMS', UPPER(@CurDayObj))
        IF @ItemsKeyPos > 0
        BEGIN
            SELECT @ArrStart = CHARINDEX('[', @CurDayObj, @ItemsKeyPos)
            IF @ArrStart > 0
            BEGIN
                SELECT @ScanPos = @ArrStart + 1, @Depth = 1, @ArrEnd = 0
                WHILE @Depth > 0
                BEGIN
                    SELECT @NextOpen  = CHARINDEX('[', @CurDayObj, @ScanPos)
                    SELECT @NextClose = CHARINDEX(']', @CurDayObj, @ScanPos)
                    IF @NextClose = 0 BREAK
                    IF @NextOpen > 0 AND @NextOpen < @NextClose
                        SELECT @Depth = @Depth + 1, @ScanPos = @NextOpen + 1
                    ELSE
                    BEGIN
                        SELECT @Depth = @Depth - 1, @ScanPos = @NextClose + 1
                        IF @Depth = 0 SELECT @ArrEnd = @NextClose
                    END
                END
                IF @ArrEnd > @ArrStart
                BEGIN
                    SELECT @ItemsSubStr = SUBSTRING(@CurDayObj, @ArrStart + 1, @ArrEnd - @ArrStart - 1)
                    SELECT @CurDayHead  = STUFF(@CurDayObj, @ArrStart, @ArrEnd - @ArrStart + 1, '')
                END
            END
        END

        -- Advance outer cursor immediately so CONTINUE branches never stall
        SELECT @DaySubStr = SUBSTRING(@DaySubStr, @DayEnd + 1, DATALENGTH(@DaySubStr))

        SELECT @DayIndex = 0, @OverrideHoliday = 0
        SELECT @DayStartTime = @PSTARTTIME, @DayEndTime = @PENDTIME
        SELECT @DaySlotId = NULL, @SlotNo = NULL
        SELECT @TimingUpdated = 0, @IsNewSlot = 0, @ItemCount = 0

        -- Extract DAYINDEX
        IF CHARINDEX('DAYINDEX', UPPER(@CurDayHead)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('DAYINDEX', UPPER(@CurDayHead)) + 8
            WHILE SUBSTRING(@CurDayHead, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            SELECT @ValStr = ''
            WHILE SUBSTRING(@CurDayHead, @Pos, 1) >= '0' AND SUBSTRING(@CurDayHead, @Pos, 1) <= '9'
            BEGIN
                SELECT @ValStr = @ValStr + SUBSTRING(@CurDayHead, @Pos, 1)
                SELECT @Pos = @Pos + 1
            END
            IF @ValStr <> '' SELECT @DayIndex = CONVERT(INT, @ValStr)
        END

        SELECT @ServDate = DATEADD(day, @DayIndex, @PSTARTDATE)
        SELECT @ServDateStr = STUFF(STUFF(CONVERT(CHAR(8), @ServDate, 112), 7, 0, '-'), 5, 0, '-')

        -- Extract OVERRIDEHOLIDAY
        IF CHARINDEX('OVERRIDEHOLIDAY', UPPER(@CurDayHead)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('OVERRIDEHOLIDAY', UPPER(@CurDayHead)) + 15
            WHILE SUBSTRING(@CurDayHead, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurDayHead, @Pos, 4)) = 'true' OR SUBSTRING(@CurDayHead, @Pos, 1) = '1'
                SELECT @OverrideHoliday = 1
            ELSE
                SELECT @OverrideHoliday = 0
        END

        -- Extract STARTTIME
        IF CHARINDEX('STARTTIME', UPPER(@CurDayHead)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('STARTTIME', UPPER(@CurDayHead)) + 9
            WHILE SUBSTRING(@CurDayHead, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            SELECT @ValStr = SUBSTRING(@CurDayHead, @Pos, 5)
            IF @ValStr LIKE '[0-2][0-9]:[0-5][0-9]' SELECT @DayStartTime = @ValStr
        END

        -- Extract ENDTIME
        IF CHARINDEX('ENDTIME', UPPER(@CurDayHead)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('ENDTIME', UPPER(@CurDayHead)) + 7
            WHILE SUBSTRING(@CurDayHead, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            SELECT @ValStr = SUBSTRING(@CurDayHead, @Pos, 5)
            IF @ValStr LIKE '[0-2][0-9]:[0-5][0-9]' SELECT @DayEndTime = @ValStr
        END

        -- Check Holiday
        SELECT @HolidayId = NULL, @HolidayName = NULL
        SELECT TOP 1 @HolidayId = HOLIDAYID, @HolidayName = HOLIDAYNAME
        FROM dbo.CMS_HOLIDAY
        WHERE STATUSID = 10
          AND (
            DATEDIFF(day, HOLIDAYDATE, @ServDate) = 0
            OR (ISRECURRING = 1 AND DATEPART(month, HOLIDAYDATE) = DATEPART(month, @ServDate) AND DATEPART(day, HOLIDAYDATE) = DATEPART(day, @ServDate))
          )

        IF @HolidayId IS NOT NULL AND @OverrideHoliday = 0
        BEGIN
            INSERT INTO #TMP_BULK_RESULTS (date, daySlotId, slotNo, isNewSlot, itemsInserted, timingUpdated, skipped, reason, statusId, action)
            VALUES (@ServDateStr, NULL, NULL, 0, 0, 0, 1, 'Holiday: ' + @HolidayName + ' (Canteen Closed)', NULL, @PACTION)
            CONTINUE
        END

        -- Check existing slot
        SELECT @DaySlotId = NULL, @SlotNo = NULL
        SELECT @DaySlotId = DAYSLOTID, @SlotNo = SLOTNO, 
               @ExistingStart = CONVERT(VARCHAR(5), STARTTIME), 
               @ExistingEnd = CONVERT(VARCHAR(5), ENDTIME),
               @ExistingStatusId = STATUSID, 
               @ExistingApprStatusId = APPRSTATUSID
        FROM dbo.CMS_DAYSLOT
        WHERE CANTEENID = @PCANTEENID AND SERVICEID = @PSERVICEID AND DATEDIFF(day, SERVICEDATE, @ServDate) = 0

        IF @DaySlotId IS NOT NULL
        BEGIN
            SELECT @HasBookings = COUNT(*)
            FROM dbo.CMS_BOOKITEM BI
            JOIN dbo.CMS_DAYMENU DM ON BI.DAYMENUID = DM.DAYMENUID
            WHERE DM.DAYSLOTID = @DaySlotId

            SELECT @IsLocked = CASE WHEN @ExistingApprStatusId = 22 OR @HasBookings > 0 THEN 1 ELSE 0 END

            IF @IsLocked = 1
            BEGIN
                IF (SUBSTRING(@DayStartTime, 1, 5) <> SUBSTRING(@ExistingStart, 1, 5) 
                    OR SUBSTRING(@DayEndTime, 1, 5) <> SUBSTRING(@ExistingEnd, 1, 5))
                BEGIN
                    UPDATE dbo.CMS_DAYSLOT
                    SET STARTTIME = @DayStartTime, ENDTIME = @DayEndTime, UPDATEDAT = GETDATE()
                    WHERE DAYSLOTID = @DaySlotId

                    SELECT @SlothistId = COALESCE(MAX(SLOTHISTID), 0) + 1 FROM dbo.CMS_SLOTHIST
                    INSERT INTO dbo.CMS_SLOTHIST (
                        SLOTHISTID, DAYSLOTID, SLOTNO, SERVICEID, CANTEENID, SERVICEDATE, STARTTIME, ENDTIME, 
                        STATUSID, APPRSTATUSID, CHANGEDBY, CHGREASON
                    ) VALUES (
                        @SlothistId, @DaySlotId, @SlotNo, @PSERVICEID, @PCANTEENID, @ServDate, @DayStartTime, @DayEndTime, 
                        @ExistingStatusId, @ExistingApprStatusId, @PUSERID, 'Bulk Timing Adjustment'
                    )
                    SELECT @TimingUpdated = 1
                END

                INSERT INTO #TMP_BULK_RESULTS (date, daySlotId, slotNo, isNewSlot, itemsInserted, timingUpdated, skipped, reason, statusId, action)
                VALUES (
                    @ServDateStr, @DaySlotId, @SlotNo, 0, 0, @TimingUpdated, 1,
                    CASE WHEN @TimingUpdated = 1 
                         THEN 'Day menu already published (items locked) - Day slot timing updated'
                         ELSE 'Day menu already published - items and timings locked' END,
                    @ExistingApprStatusId, @PACTION
                )
                CONTINUE
            END
            ELSE
            BEGIN
                SELECT @ChangeReason = CASE WHEN @PACTION = 'DRAFT' THEN 'Bulk Draft Updated'
                                            WHEN @PACTION = 'SUBMIT' THEN 'Bulk Submitted for Approval'
                                            ELSE 'Bulk Approved & Published' END

                UPDATE dbo.CMS_DAYSLOT 
                SET STARTTIME = @DayStartTime, ENDTIME = @DayEndTime, APPRSTATUSID = @PTARGETAPPRSTATUS,
                    MENUSUBMITTEDBY = CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN @PUSERID ELSE MENUSUBMITTEDBY END,
                    MENUSUBMITTEDAT = CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN GETDATE() ELSE MENUSUBMITTEDAT END,
                    MENUAPPROVEDBY = CASE WHEN @PTARGETAPPRSTATUS = 22 THEN @PUSERID ELSE NULL END,
                    MENUAPPROVEDAT = CASE WHEN @PTARGETAPPRSTATUS = 22 THEN GETDATE() ELSE NULL END,
                    UPDATEDAT = GETDATE()
                WHERE DAYSLOTID = @DaySlotId

                SELECT @SlothistId = COALESCE(MAX(SLOTHISTID), 0) + 1 FROM dbo.CMS_SLOTHIST
                INSERT INTO dbo.CMS_SLOTHIST (
                    SLOTHISTID, DAYSLOTID, SLOTNO, SERVICEID, CANTEENID, SERVICEDATE,
                    STARTTIME, ENDTIME, STATUSID, APPRSTATUSID, MENUSUBMITTEDBY, MENUSUBMITTEDAT,
                    MENUAPPROVEDBY, MENUAPPROVEDAT, CHANGEDBY, CHGREASON
                ) VALUES (
                    @SlothistId, @DaySlotId, @SlotNo, @PSERVICEID, @PCANTEENID, @ServDate, @DayStartTime, @DayEndTime,
                    10, @PTARGETAPPRSTATUS,
                    CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN @PUSERID ELSE NULL END,
                    CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN GETDATE() ELSE NULL END,
                    CASE WHEN @PTARGETAPPRSTATUS = 22 THEN @PUSERID ELSE NULL END,
                    CASE WHEN @PTARGETAPPRSTATUS = 22 THEN GETDATE() ELSE NULL END,
                    @PUSERID, @ChangeReason
                )

                DELETE FROM dbo.CMS_DAYMENU WHERE DAYSLOTID = @DaySlotId
            END
        END
        ELSE
        BEGIN
            -- Generate new Slot
            EXEC dbo.CMSGENAUTO 'CMS_DAYSLOT', 'SLOTNO', @SlotNo OUTPUT

            SELECT @ChangeReason = CASE WHEN @PACTION = 'DRAFT' THEN 'Bulk Draft Creation'
                                        WHEN @PACTION = 'SUBMIT' THEN 'Bulk Creation - Submitted for Approval'
                                        ELSE 'Bulk Creation - Approved & Published' END

            INSERT INTO dbo.CMS_DAYSLOT (
                SLOTNO, CANTEENID, SERVICEID, SERVICEDATE, STARTTIME, ENDTIME,
                STATUSID, APPRSTATUSID, MENUSUBMITTEDBY, MENUSUBMITTEDAT, MENUAPPROVEDBY, MENUAPPROVEDAT, CREATEDBY
            ) VALUES (
                @SlotNo, @PCANTEENID, @PSERVICEID, @ServDate, @DayStartTime, @DayEndTime,
                10, @PTARGETAPPRSTATUS,
                CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN @PUSERID ELSE NULL END,
                CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN GETDATE() ELSE NULL END,
                CASE WHEN @PTARGETAPPRSTATUS = 22 THEN @PUSERID ELSE NULL END,
                CASE WHEN @PTARGETAPPRSTATUS = 22 THEN GETDATE() ELSE NULL END,
                @PUSERID
            )
            SELECT @DaySlotId = @@IDENTITY
            SELECT @IsNewSlot = 1

            SELECT @SlothistId = COALESCE(MAX(SLOTHISTID), 0) + 1 FROM dbo.CMS_SLOTHIST
            INSERT INTO dbo.CMS_SLOTHIST (
                SLOTHISTID, DAYSLOTID, SLOTNO, SERVICEID, CANTEENID, SERVICEDATE,
                STARTTIME, ENDTIME, STATUSID, APPRSTATUSID, MENUSUBMITTEDBY, MENUSUBMITTEDAT,
                MENUAPPROVEDBY, MENUAPPROVEDAT, CHANGEDBY, CHGREASON
            ) VALUES (
                @SlothistId, @DaySlotId, @SlotNo, @PSERVICEID, @PCANTEENID, @ServDate, @DayStartTime, @DayEndTime,
                10, @PTARGETAPPRSTATUS,
                CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN @PUSERID ELSE NULL END,
                CASE WHEN @PTARGETAPPRSTATUS IN (21, 22) THEN GETDATE() ELSE NULL END,
                CASE WHEN @PTARGETAPPRSTATUS = 22 THEN @PUSERID ELSE NULL END,
                CASE WHEN @PTARGETAPPRSTATUS = 22 THEN GETDATE() ELSE NULL END,
                @PUSERID, @ChangeReason
            )
        END

        -- Parse Items for this day (sliced per {...} item object)
        IF @ItemsSubStr <> ''
        BEGIN
            SELECT @DefaultCutoff = DATEADD(hour, -1, @ServDate)
            SELECT @ItemSub = @ItemsSubStr

            WHILE CHARINDEX('{', @ItemSub) > 0
            BEGIN
                SELECT @ItemStart = CHARINDEX('{', @ItemSub)
                SELECT @ItemEnd = CHARINDEX('}', @ItemSub, @ItemStart)
                IF @ItemEnd = 0 BREAK
                SELECT @CurItemObj = SUBSTRING(@ItemSub, @ItemStart, @ItemEnd - @ItemStart + 1)

                SELECT @IId = NULL, @IBase = 0, @ISpecial = 0, @IPrebook = 1, @IKiosk = 1
                SELECT @IAvail = NULL, @IMax = 1
                SELECT @IBook = @DefaultCutoff, @ICancel = @DefaultCutoff

                -- MENUITEMID
                IF CHARINDEX('MENUITEMID', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('MENUITEMID', UPPER(@CurItemObj)) + 10
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    SELECT @ValStr = ''
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) >= '0' AND SUBSTRING(@CurItemObj, @Pos, 1) <= '9'
                    BEGIN
                        SELECT @ValStr = @ValStr + SUBSTRING(@CurItemObj, @Pos, 1)
                        SELECT @Pos = @Pos + 1
                    END
                    IF @ValStr <> '' SELECT @IId = CONVERT(INT, @ValStr)
                END

                -- ISBASE
                IF CHARINDEX('ISBASE', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('ISBASE', UPPER(@CurItemObj)) + 6
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 4)) = 'true' OR SUBSTRING(@CurItemObj, @Pos, 1) = '1'
                        SELECT @IBase = 1
                    ELSE
                        SELECT @IBase = 0
                END

                -- ISSPECIAL
                IF CHARINDEX('ISSPECIAL', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('ISSPECIAL', UPPER(@CurItemObj)) + 9
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 4)) = 'true' OR SUBSTRING(@CurItemObj, @Pos, 1) = '1'
                        SELECT @ISpecial = 1
                    ELSE
                        SELECT @ISpecial = 0
                END

                -- ISPREBOOK
                IF CHARINDEX('ISPREBOOK', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('ISPREBOOK', UPPER(@CurItemObj)) + 9
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 5)) = 'false' OR SUBSTRING(@CurItemObj, @Pos, 1) = '0'
                        SELECT @IPrebook = 0
                    ELSE
                        SELECT @IPrebook = 1
                END

                -- ISKIOSK
                IF CHARINDEX('ISKIOSK', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('ISKIOSK', UPPER(@CurItemObj)) + 7
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 5)) = 'false' OR SUBSTRING(@CurItemObj, @Pos, 1) = '0'
                        SELECT @IKiosk = 0
                    ELSE
                        SELECT @IKiosk = 1
                END

                -- MAXQTY
                IF CHARINDEX('MAXQTY', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('MAXQTY', UPPER(@CurItemObj)) + 6
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    SELECT @ValStr = ''
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) >= '0' AND SUBSTRING(@CurItemObj, @Pos, 1) <= '9'
                    BEGIN
                        SELECT @ValStr = @ValStr + SUBSTRING(@CurItemObj, @Pos, 1)
                        SELECT @Pos = @Pos + 1
                    END
                    IF @ValStr <> '' SELECT @IMax = CONVERT(INT, @ValStr)
                END

                -- AVAILQTY
                IF CHARINDEX('AVAILQTY', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('AVAILQTY', UPPER(@CurItemObj)) + 8
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 4)) <> 'null'
                    BEGIN
                        SELECT @ValStr = ''
                        WHILE SUBSTRING(@CurItemObj, @Pos, 1) >= '0' AND SUBSTRING(@CurItemObj, @Pos, 1) <= '9'
                        BEGIN
                            SELECT @ValStr = @ValStr + SUBSTRING(@CurItemObj, @Pos, 1)
                            SELECT @Pos = @Pos + 1
                        END
                        IF @ValStr <> '' SELECT @IAvail = CONVERT(INT, @ValStr)
                    END
                END

                -- BOOKUNTIL (Safely handles ISO format with T)
                IF CHARINDEX('BOOKUNTIL', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('BOOKUNTIL', UPPER(@CurItemObj)) + 9
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 4)) <> 'null'
                    BEGIN
                        SELECT @ValStr = SUBSTRING(@CurItemObj, @Pos, 19)
                        IF CHARINDEX('T', @ValStr) > 0
                            SELECT @ValStr = STUFF(@ValStr, CHARINDEX('T', @ValStr), 1, ' ')
                        IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]', @ValStr) = 1
                            SELECT @IBook = DATEADD(second,
                                DATEPART(hour,   CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 3600 +
                                DATEPART(minute, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 60 +
                                DATEPART(second, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)),
                                CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112))
                        ELSE IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]', LEFT(@ValStr, 10)) = 1
                            SELECT @IBook = CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112)
                    END
                END

                -- CANCELUNTIL (Safely handles ISO format with T)
                IF CHARINDEX('CANCELUNTIL', UPPER(@CurItemObj)) > 0
                BEGIN
                    SELECT @Pos = CHARINDEX('CANCELUNTIL', UPPER(@CurItemObj)) + 11
                    WHILE SUBSTRING(@CurItemObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
                    IF LOWER(SUBSTRING(@CurItemObj, @Pos, 4)) <> 'null'
                    BEGIN
                        SELECT @ValStr = SUBSTRING(@CurItemObj, @Pos, 19)
                        IF CHARINDEX('T', @ValStr) > 0
                            SELECT @ValStr = STUFF(@ValStr, CHARINDEX('T', @ValStr), 1, ' ')
                        IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]', @ValStr) = 1
                            SELECT @ICancel = DATEADD(second,
                                DATEPART(hour,   CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 3600 +
                                DATEPART(minute, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 60 +
                                DATEPART(second, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)),
                                CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112))
                        ELSE IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]', LEFT(@ValStr, 10)) = 1
                            SELECT @ICancel = CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112)
                    END
                END

                IF @IId IS NOT NULL
                BEGIN
                    EXEC dbo.CMSGENAUTO 'CMS_DAYMENU', 'DMENUNO', @DMenuNo OUTPUT

                    INSERT INTO dbo.CMS_DAYMENU (
                        DMENUNO, DAYSLOTID, MENUITEMID, ISBASE, ISSPECIAL, ISPREBOOK, ISKIOSK,
                        BOOKUNTIL, CANCELUNTIL, AVAILQTY, MAXQTY, STATUSID, CREATEDBY
                    ) VALUES (
                        @DMenuNo, @DaySlotId, @IId, @IBase, @ISpecial, @IPrebook, @IKiosk,
                        COALESCE(@IBook, @DefaultCutoff), COALESCE(@ICancel, @DefaultCutoff),
                        @IAvail, @IMax, 10, @PUSERID
                    )
                    SELECT @ItemCount = @ItemCount + 1
                END

                SELECT @ItemSub = SUBSTRING(@ItemSub, @ItemEnd + 1, DATALENGTH(@ItemSub))
            END
        END

        INSERT INTO #TMP_BULK_RESULTS (date, daySlotId, slotNo, isNewSlot, itemsInserted, timingUpdated, skipped, reason, statusId, action)
        VALUES (@ServDateStr, @DaySlotId, @SlotNo, @IsNewSlot, @ItemCount, 0, 0, NULL, @PTARGETAPPRSTATUS, @PACTION)
    END

    COMMIT TRANSACTION

    SELECT * FROM #TMP_BULK_RESULTS
    DROP TABLE #TMP_BULK_RESULTS
    RETURN 0
END
GO