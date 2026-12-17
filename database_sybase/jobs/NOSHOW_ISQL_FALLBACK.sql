/* ============================================================
   FILE    : NOSHOW_ISQL_FALLBACK.sql
   ENGINE  : SAP Sybase ASE 16.0+
   PURPOSE : End-of-day no-show sweep fallback for OS cron / isql.
             Marks unclaimed 'CRT' bookings up to yesterday (IST) as
             No-Show ('NOS', STATUSID = 34) via dbo.CMSNOSHOWBOOK.
             Use yesterday IST so offline kiosks can finish syncing
             late meal deliveries before bookings close out.
   USAGE   :
     isql -U sa -P <pwd> -S MYSYBASE -i NOSHOW_ISQL_FALLBACK.sql
   ============================================================ */
USE cowaa
GO

DECLARE @VTODAY_IST     DATETIME
DECLARE @VCUTOFF_DATE   DATETIME
DECLARE @VSYSTEM_USERID INT

SELECT @VTODAY_IST   = DATEADD(mi, 330, GETUTCDATE())
SELECT @VCUTOFF_DATE = CONVERT(DATETIME, CONVERT(CHAR(8), DATEADD(day, -1, @VTODAY_IST), 112))

SELECT @VSYSTEM_USERID = MIN(U.USERID)
FROM dbo.CMS_USER U
JOIN dbo.CMS_USERROLE UR ON UR.USERID = U.USERID
JOIN dbo.CMS_ROLE R ON R.ROLEID = UR.ROLEID
WHERE R.ROLECODE = 'SYSADM' AND U.ISACTIVE = 1 AND UR.ISACTIVE = 1

IF @VSYSTEM_USERID IS NULL
    SELECT @VSYSTEM_USERID = 1

EXEC dbo.CMSNOSHOWBOOK @VCUTOFF_DATE, NULL, @VSYSTEM_USERID
GO
