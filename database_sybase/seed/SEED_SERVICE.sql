/* ============================================================
   FILE    : SEED_SERVICE.sql
   ENGINE  : SAP Sybase ASE 16
   PURPOSE : Seeds standard canteen meal services via dbo.CMSADDSERV.
   NOTES   : Safe to run on fresh databases or rerun repeatedly (idempotent).
             Requires SEED_STATUS.sql and SEED_DATA.sql first.
   ============================================================ */

USE CMS_DB
GO

IF OBJECT_ID('dbo.TMP_SEED_SERVICES') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_SERVICES
GO

CREATE PROCEDURE dbo.TMP_SEED_SERVICES
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @v_mgr_id INT

    -- Look up Canteen Manager ID (mgr1, fallback to 2 if not found)
    SELECT TOP 1 @v_mgr_id = USERID
    FROM dbo.CMS_USER
    WHERE LOGINID = 'mgr1'

    IF @v_mgr_id IS NULL
        SELECT @v_mgr_id = 2

    -- 1. Breakfast Service (07:30 - 09:30)
    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_SERVICE WHERE SERVCODE = 'BREAKFAST')
        EXEC dbo.CMSADDSERV 'BREAKFAST', 'Breakfast', '07:30:00', '09:30:00', @v_mgr_id

    -- 2. Lunch Service (12:00 - 14:30)
    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_SERVICE WHERE SERVCODE = 'LUNCH')
        EXEC dbo.CMSADDSERV 'LUNCH', 'Lunch', '12:00:00', '14:30:00', @v_mgr_id

    -- 3. Evening Snacks & Tea Service (16:00 - 18:00)
    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_SERVICE WHERE SERVCODE = 'SNACKS')
        EXEC dbo.CMSADDSERV 'SNACKS', 'Evening Snacks & Tea', '16:00:00', '18:00:00', @v_mgr_id

    -- 4. Dinner Service (19:30 - 21:30)
    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_SERVICE WHERE SERVCODE = 'DINNER')
        EXEC dbo.CMSADDSERV 'DINNER', 'Dinner', '19:30:00', '21:30:00', @v_mgr_id

    SELECT 'Standard meal services seeded successfully' AS STATUS
END
GO

EXEC dbo.TMP_SEED_SERVICES
GO

DROP PROCEDURE dbo.TMP_SEED_SERVICES
GO
