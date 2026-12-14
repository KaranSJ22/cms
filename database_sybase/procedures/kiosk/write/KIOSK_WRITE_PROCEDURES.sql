/* ============================================================
   KIOSK_WRITE_PROCEDURES.sql  —  Sybase ASE 16
   ============================================================ */

USE CMS_DB
GO

/* ============================================================
   CMSREGISTERKIOSKDEVICE
   Upserts hardware kiosk record for physical terminals.

   MySQL ON DUPLICATE KEY UPDATE â†’ Sybase pattern:
     IF EXISTS (HOLDLOCK UPDLOCK) ... UPDATE ... ELSE ... INSERT
   ============================================================ */

IF OBJECT_ID('dbo.CMSREGISTERKIOSKDEVICE') IS NOT NULL DROP PROCEDURE dbo.CMSREGISTERKIOSKDEVICE
GO
CREATE PROCEDURE dbo.CMSREGISTERKIOSKDEVICE
    @PDEVICECODE VARCHAR(30),
    @PDEVICENAME VARCHAR(100),
    @PIPADDRESS  VARCHAR(45),
    @PMACADDRESS VARCHAR(17),
    @PCANTEENID  INT,
    @PKIOSKTYPE  VARCHAR(30),
    @PUSERID     INT
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @VCANTEENSTATUSID INT
    DECLARE @VKIOSKID         INT
    DECLARE @VERR             INT

    IF @PDEVICECODE IS NULL OR LTRIM(RTRIM(@PDEVICECODE)) = ''
    BEGIN
        RAISERROR 20793 'Device code is required'
        RETURN 1
    END
    IF @PIPADDRESS IS NULL OR LTRIM(RTRIM(@PIPADDRESS)) = ''
    BEGIN
        RAISERROR 20794 'Static IP address is required'
        RETURN 1
    END
    IF @PCANTEENID IS NULL
    BEGIN
        RAISERROR 20795 'Canteen facility ID is required'
        RETURN 1
    END
    IF @PKIOSKTYPE NOT IN ('STAFF_COUNTER', 'EMP_SELF_SERVICE')
    BEGIN
        RAISERROR 20796 'Invalid Kiosk Type. Must be STAFF_COUNTER or EMP_SELF_SERVICE'
        RETURN 1
    END

    SELECT @VCANTEENSTATUSID = STATUSID FROM dbo.CMS_CANTEEN WHERE CANTEENID = @PCANTEENID
    IF @VCANTEENSTATUSID IS NULL
    BEGIN
        RAISERROR 20797 'Target canteen facility not found'
        RETURN 1
    END

    BEGIN TRANSACTION

    /* Atomic upsert: HOLDLOCK prevents phantom insert between check and write */
    IF EXISTS (
        SELECT 1 FROM dbo.CMS_KIOSK HOLDLOCK
        WHERE  DEVICECODE = LTRIM(RTRIM(@PDEVICECODE))
    )
    BEGIN
        UPDATE dbo.CMS_KIOSK
        SET    DEVICENAME  = LTRIM(RTRIM(@PDEVICENAME)),
               IPADDRESS   = LTRIM(RTRIM(@PIPADDRESS)),
               MACADDRESS  = LTRIM(RTRIM(@PMACADDRESS)),
               CANTEENID   = @PCANTEENID,
               KIOSKTYPE   = @PKIOSKTYPE,
               UPDATEDBY   = @PUSERID,
               UPDATEDAT   = GETDATE()
        WHERE  DEVICECODE  = LTRIM(RTRIM(@PDEVICECODE))

        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20798 'Failed to update kiosk device'
            RETURN 1
        END
    END
    ELSE
    BEGIN
        INSERT INTO dbo.CMS_KIOSK
               (DEVICECODE, DEVICENAME, IPADDRESS, MACADDRESS,
                CANTEENID, KIOSKTYPE, STATUSID, CREATEDBY)
        VALUES (LTRIM(RTRIM(@PDEVICECODE)),
                LTRIM(RTRIM(@PDEVICENAME)),
                LTRIM(RTRIM(@PIPADDRESS)),
                LTRIM(RTRIM(@PMACADDRESS)),
                @PCANTEENID, @PKIOSKTYPE, 10, @PUSERID)

        SELECT @VERR = @@error
        IF @VERR <> 0
        BEGIN
            ROLLBACK TRANSACTION
            RAISERROR 20799 'Failed to insert kiosk device'
            RETURN 1
        END
    END

    SELECT @VKIOSKID = KIOSKID FROM dbo.CMS_KIOSK
    WHERE  DEVICECODE = LTRIM(RTRIM(@PDEVICECODE))

    COMMIT TRANSACTION
    SELECT @VKIOSKID AS KIOSKID, 'SUCCESS' AS RESULT
    RETURN 0
END
GO


/* ============================================================
   CMSHEARTBEATKIOSK
   Updates telemetry timestamp and last seen IP for a kiosk.
   Simple fire-and-forget; no transaction needed for a single UPDATE.
   ============================================================ */

IF OBJECT_ID('dbo.CMSHEARTBEATKIOSK') IS NOT NULL DROP PROCEDURE dbo.CMSHEARTBEATKIOSK
GO
CREATE PROCEDURE dbo.CMSHEARTBEATKIOSK
    @PKIOSKID   INT,
    @PIPADDRESS VARCHAR(45) = NULL
AS
BEGIN
    SET NOCOUNT ON
    UPDATE dbo.CMS_KIOSK
    SET    LASTHEARTBEATAT = GETDATE(),
           LASTSEENIP      = COALESCE(@PIPADDRESS, LASTSEENIP)
    WHERE  KIOSKID = @PKIOSKID

    SELECT @PKIOSKID AS KIOSKID, 'HEARTBEAT_ACK' AS STATUS
    RETURN 0
END
GO


/* ============================================================
   CMSUPDATEKIOSKSTATUS
   Updates hardware terminal active status
   ============================================================ */

IF OBJECT_ID('dbo.CMSUPDATEKIOSKSTATUS') IS NOT NULL DROP PROCEDURE dbo.CMSUPDATEKIOSKSTATUS
GO
CREATE PROCEDURE dbo.CMSUPDATEKIOSKSTATUS
    @PKIOSKID  INT,
    @PSTATUSID INT,
    @PUSERID   INT
AS
BEGIN
    SET NOCOUNT ON

    UPDATE dbo.CMS_KIOSK
    SET STATUSID  = @PSTATUSID,
        UPDATEDBY = @PUSERID,
        UPDATEDAT = GETDATE()
    WHERE KIOSKID = @PKIOSKID

    IF @@ROWCOUNT = 0
    BEGIN
        RAISERROR 20809 'Kiosk device not found'
        RETURN 1
    END

    SELECT @PKIOSKID AS KIOSKID, @PSTATUSID AS STATUSID, 'SUCCESS' AS RESULT
    RETURN 0
END
GO
