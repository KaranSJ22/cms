USE cowaa
GO

IF OBJECT_ID('dbo.CMSREPLACEDMENUITEMS') IS NOT NULL DROP PROCEDURE dbo.CMSREPLACEDMENUITEMS
GO
CREATE PROCEDURE dbo.CMSREPLACEDMENUITEMS
    @PDAYSLOTID INT,
    @PITEMSJSON VARCHAR(8000),
    @PUSERID    INT,
    @PREMARKS   VARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON

    DECLARE @VSLOTSTATUSID  INT
    DECLARE @VSERVDATE      DATETIME
    DECLARE @VAPPRSTATUSID  INT
    DECLARE @VDMENUNO       VARCHAR(20)
    DECLARE @VSLOTHISTID    INT
    DECLARE @VERR           INT

    IF @PDAYSLOTID IS NULL
    BEGIN
        RAISERROR 20763 'Day Slot ID is required'
        RETURN 1
    END

    IF @PITEMSJSON IS NULL OR LTRIM(RTRIM(@PITEMSJSON)) = '' OR @PITEMSJSON = '[]'
    BEGIN
        RAISERROR 20764 'Items JSON array is required'
        RETURN 1
    END

    SELECT @VSLOTSTATUSID = STATUSID, 
           @VSERVDATE = SERVICEDATE, 
           @VAPPRSTATUSID = APPRSTATUSID
    FROM dbo.CMS_DAYSLOT 
    WHERE DAYSLOTID = @PDAYSLOTID

    IF @VSLOTSTATUSID IS NULL
    BEGIN
        RAISERROR 20765 'Day slot not found'
        RETURN 1
    END

    IF @VSLOTSTATUSID <> 10
    BEGIN
        RAISERROR 20766 'Day slot must be active (10 = ACT)'
        RETURN 1
    END

    BEGIN TRANSACTION

    DELETE FROM dbo.CMS_DAYMENU WHERE DAYSLOTID = @PDAYSLOTID
    SELECT @VERR = @@error
    IF @VERR <> 0
    BEGIN
        ROLLBACK TRANSACTION
        RAISERROR 20767 'Failed to clear previous day menu items'
        RETURN 1
    END

    -- Parse items and insert (slice each {...} object cleanly so missing keys never bleed across items)
    DECLARE @SubStr VARCHAR(8000), @CurObj VARCHAR(8000)
    DECLARE @Pos INT, @ObjStart INT, @ObjEnd INT
    DECLARE @ItemId INT, @IsBase TINYINT, @IsSpecial TINYINT, @IsPrebook TINYINT, @IsKiosk TINYINT
    DECLARE @AvailQty INT, @MaxQty INT
    DECLARE @BookUntil DATETIME, @CancelUntil DATETIME
    DECLARE @ValStr VARCHAR(50)

    SELECT @SubStr = @PITEMSJSON
    WHILE CHARINDEX('{', @SubStr) > 0
    BEGIN
        SELECT @ObjStart = CHARINDEX('{', @SubStr)
        SELECT @ObjEnd = CHARINDEX('}', @SubStr, @ObjStart)
        IF @ObjEnd = 0 BREAK
        SELECT @CurObj = SUBSTRING(@SubStr, @ObjStart, @ObjEnd - @ObjStart + 1)

        -- Defaults
        SELECT @ItemId = NULL, @IsBase = 1, @IsSpecial = 0, @IsPrebook = 1, @IsKiosk = 1
        SELECT @AvailQty = NULL, @MaxQty = 1
        SELECT @BookUntil = DATEADD(hour, -1, @VSERVDATE), @CancelUntil = DATEADD(minute, -30, @VSERVDATE)

        -- MENUITEMID
        IF CHARINDEX('MENUITEMID', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('MENUITEMID', UPPER(@CurObj)) + 10
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            SELECT @ValStr = ''
            WHILE SUBSTRING(@CurObj, @Pos, 1) >= '0' AND SUBSTRING(@CurObj, @Pos, 1) <= '9'
            BEGIN
                SELECT @ValStr = @ValStr + SUBSTRING(@CurObj, @Pos, 1)
                SELECT @Pos = @Pos + 1
            END
            IF @ValStr <> '' SELECT @ItemId = CONVERT(INT, @ValStr)
        END

        -- ISBASE
        IF CHARINDEX('ISBASE', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('ISBASE', UPPER(@CurObj)) + 6
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 5)) = 'false' OR SUBSTRING(@CurObj, @Pos, 1) = '0'
                SELECT @IsBase = 0
            ELSE
                SELECT @IsBase = 1
        END

        -- ISSPECIAL
        IF CHARINDEX('ISSPECIAL', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('ISSPECIAL', UPPER(@CurObj)) + 9
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 4)) = 'true' OR SUBSTRING(@CurObj, @Pos, 1) = '1'
                SELECT @IsSpecial = 1
            ELSE
                SELECT @IsSpecial = 0
        END

        -- ISPREBOOK
        IF CHARINDEX('ISPREBOOK', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('ISPREBOOK', UPPER(@CurObj)) + 9
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 5)) = 'false' OR SUBSTRING(@CurObj, @Pos, 1) = '0'
                SELECT @IsPrebook = 0
            ELSE
                SELECT @IsPrebook = 1
        END

        -- ISKIOSK
        IF CHARINDEX('ISKIOSK', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('ISKIOSK', UPPER(@CurObj)) + 7
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 5)) = 'false' OR SUBSTRING(@CurObj, @Pos, 1) = '0'
                SELECT @IsKiosk = 0
            ELSE
                SELECT @IsKiosk = 1
        END

        -- MAXQTY
        IF CHARINDEX('MAXQTY', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('MAXQTY', UPPER(@CurObj)) + 6
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            SELECT @ValStr = ''
            WHILE SUBSTRING(@CurObj, @Pos, 1) >= '0' AND SUBSTRING(@CurObj, @Pos, 1) <= '9'
            BEGIN
                SELECT @ValStr = @ValStr + SUBSTRING(@CurObj, @Pos, 1)
                SELECT @Pos = @Pos + 1
            END
            IF @ValStr <> '' SELECT @MaxQty = CONVERT(INT, @ValStr)
        END

        -- AVAILQTY
        IF CHARINDEX('AVAILQTY', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('AVAILQTY', UPPER(@CurObj)) + 8
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 4)) <> 'null'
            BEGIN
                SELECT @ValStr = ''
                WHILE SUBSTRING(@CurObj, @Pos, 1) >= '0' AND SUBSTRING(@CurObj, @Pos, 1) <= '9'
                BEGIN
                    SELECT @ValStr = @ValStr + SUBSTRING(@CurObj, @Pos, 1)
                    SELECT @Pos = @Pos + 1
                END
                IF @ValStr <> '' SELECT @AvailQty = CONVERT(INT, @ValStr)
            END
        END

        -- BOOKUNTIL
        IF CHARINDEX('BOOKUNTIL', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('BOOKUNTIL', UPPER(@CurObj)) + 9
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 4)) <> 'null'
            BEGIN
                SELECT @ValStr = SUBSTRING(@CurObj, @Pos, 19)
                IF CHARINDEX('T', @ValStr) > 0
                    SELECT @ValStr = STUFF(@ValStr, CHARINDEX('T', @ValStr), 1, ' ')
                IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]', @ValStr) = 1
                    SELECT @BookUntil = DATEADD(second,
                        DATEPART(hour,   CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 3600 +
                        DATEPART(minute, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 60 +
                        DATEPART(second, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)),
                        CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112))
                ELSE IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]', LEFT(@ValStr, 10)) = 1
                    SELECT @BookUntil = CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112)
            END
        END

        -- CANCELUNTIL
        IF CHARINDEX('CANCELUNTIL', UPPER(@CurObj)) > 0
        BEGIN
            SELECT @Pos = CHARINDEX('CANCELUNTIL', UPPER(@CurObj)) + 11
            WHILE SUBSTRING(@CurObj, @Pos, 1) IN ('"', ':', ' ') SELECT @Pos = @Pos + 1
            IF LOWER(SUBSTRING(@CurObj, @Pos, 4)) <> 'null'
            BEGIN
                SELECT @ValStr = SUBSTRING(@CurObj, @Pos, 19)
                IF CHARINDEX('T', @ValStr) > 0
                    SELECT @ValStr = STUFF(@ValStr, CHARINDEX('T', @ValStr), 1, ' ')
                IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9]', @ValStr) = 1
                    SELECT @CancelUntil = DATEADD(second,
                        DATEPART(hour,   CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 3600 +
                        DATEPART(minute, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)) * 60 +
                        DATEPART(second, CONVERT(DATETIME, SUBSTRING(@ValStr, 12, 8), 108)),
                        CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112))
                ELSE IF PATINDEX('[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]', LEFT(@ValStr, 10)) = 1
                    SELECT @CancelUntil = CONVERT(DATETIME, SUBSTRING(@ValStr, 1, 4) + SUBSTRING(@ValStr, 6, 2) + SUBSTRING(@ValStr, 9, 2), 112)
            END
        END

        IF @ItemId IS NOT NULL
        BEGIN
            IF @IsSpecial = 1 AND @AvailQty IS NULL
            BEGIN
                ROLLBACK TRANSACTION
                RAISERROR 20890 'AVAILQTY is required for special menu items'
                RETURN 1
            END

            EXEC dbo.CMSGENAUTO 'CMS_DAYMENU', 'DMENUNO', @VDMENUNO OUTPUT

            INSERT INTO dbo.CMS_DAYMENU (
                DMENUNO, DAYSLOTID, MENUITEMID, ISBASE, ISSPECIAL, ISPREBOOK, ISKIOSK,
                BOOKUNTIL, CANCELUNTIL, AVAILQTY, MAXQTY, STATUSID, CREATEDBY
            ) VALUES (
                @VDMENUNO, @PDAYSLOTID, @ItemId, @IsBase, @IsSpecial, @IsPrebook, @IsKiosk,
                @BookUntil, @CancelUntil, @AvailQty, @MaxQty, 10, @PUSERID
            )
            SELECT @VERR = @@error
            IF @VERR <> 0
            BEGIN
                ROLLBACK TRANSACTION
                RAISERROR 20768 'Failed to insert day menu item'
                RETURN 1
            END
        END

        SELECT @SubStr = SUBSTRING(@SubStr, @ObjEnd + 1, DATALENGTH(@SubStr))
    END

    -- Record History (20 = DRF)
    INSERT INTO dbo.CMS_SLOTHIST (
        DAYSLOTID, SLOTNO, SERVICEID, CANTEENID, SERVICEDATE, STARTTIME, ENDTIME, 
        STATUSID, APPRSTATUSID, MENUSUBMITTEDBY, MENUSUBMITTEDAT, MENUAPPROVEDBY, 
        MENUAPPROVEDAT, MENUREMARKS, CHANGEDBY, CHGREASON
    )
    SELECT 
        DAYSLOTID, SLOTNO, SERVICEID, CANTEENID, SERVICEDATE, STARTTIME, ENDTIME, 
        STATUSID, 20, NULL, NULL, NULL, 
        NULL, @PREMARKS, @PUSERID, 'Draft Items Replaced'
    FROM dbo.CMS_DAYSLOT WHERE DAYSLOTID = @PDAYSLOTID

    UPDATE dbo.CMS_DAYSLOT 
    SET APPRSTATUSID = 20,
        MENUSUBMITTEDBY = NULL,
        MENUSUBMITTEDAT = NULL,
        MENUAPPROVEDBY = NULL,
        MENUAPPROVEDAT = NULL,
        MENUREMARKS = @PREMARKS,
        UPDATEDAT = GETDATE()
    WHERE DAYSLOTID = @PDAYSLOTID

    COMMIT TRANSACTION

    SELECT @PDAYSLOTID AS DAYSLOTID
    RETURN 0
END
GO
