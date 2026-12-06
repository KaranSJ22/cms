/* ============================================================
   FILE    : SEED_HOLIDAYS.sql
   ENGINE  : SAP Sybase ASE 16
   PURPOSE : Seeds all 2026 national holidays in dbo.CMS_HOLIDAY.
   NOTES   : Requires SEED_STATUS.sql (STATUSID = 10) and SEED_DATA.sql (USERID = 1).
             Idempotent — inserts missing dates without wiping overrides.
   ============================================================ */

USE CMS_DB
GO

IF OBJECT_ID('dbo.TMP_SEED_ONE_HOLIDAY') IS NOT NULL
    DROP PROCEDURE dbo.TMP_SEED_ONE_HOLIDAY
GO

CREATE PROCEDURE dbo.TMP_SEED_ONE_HOLIDAY
    @PHOLIDAYDATE VARCHAR(10),
    @PHOLIDAYNAME VARCHAR(100),
    @PISRECURRING TINYINT
AS
BEGIN
    SET NOCOUNT ON
    DECLARE @VDATE DATETIME
    SELECT @VDATE = CONVERT(DATETIME, STR_REPLACE(@PHOLIDAYDATE, '-', NULL), 112)

    IF NOT EXISTS (SELECT 1 FROM dbo.CMS_HOLIDAY WHERE HOLIDAYDATE = @VDATE)
    BEGIN
        INSERT INTO dbo.CMS_HOLIDAY (HOLIDAYDATE, HOLIDAYNAME, ISRECURRING, STATUSID, CREATEDBY)
        VALUES (@VDATE, @PHOLIDAYNAME, @PISRECURRING, 10, 1)
    END
END
GO

EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-01-26', 'Republic Day', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-03-04', 'Holi', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-03-21', 'Id-ul-Fitr', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-03-26', 'Ram Navami', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-03-31', 'Mahavir Jayanti', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-04-03', 'Good Friday', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-05-01', 'Budha Purnima', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-05-27', 'Id-ul-Zuha (Bakrid)', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-06-26', 'Muharram', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-08-15', 'Independence Day', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-08-26', 'Milad-un-Nabi or Id-e-Milad', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-09-04', 'Janmashtami (Vaishnava)', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-10-02', 'Mahatma Gandhi''s Birthday', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-10-20', 'Dussehra', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-11-08', 'Diwali (Deepavali)', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-11-24', 'Guru Nanak''s Birthday', 0
EXEC dbo.TMP_SEED_ONE_HOLIDAY '2026-12-25', 'Christmas Day', 0
GO

DROP PROCEDURE dbo.TMP_SEED_ONE_HOLIDAY
GO

PRINT 'SEED_HOLIDAYS completed successfully.'
GO
